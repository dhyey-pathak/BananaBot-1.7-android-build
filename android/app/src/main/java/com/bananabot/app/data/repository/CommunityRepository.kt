package com.bananabot.app.data.repository

import com.bananabot.app.data.local.PreferencesStore
import com.bananabot.app.data.local.StoredCommunitySnapshot
import com.bananabot.app.data.model.AuthUser
import com.bananabot.app.data.model.BlockedUserEntry
import com.bananabot.app.data.model.FlavourDoc
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.ModerationReportDoc
import com.bananabot.app.data.model.MutedUserEntry
import com.bananabot.app.data.model.PrivateAccount
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.data.model.RESERVED_USERNAMES
import com.bananabot.app.data.model.ReportReason
import com.bananabot.app.data.model.STARTER_HOUSE_PERSONAS
import com.bananabot.app.data.model.ScrapbookItemDoc
import com.bananabot.app.data.model.SharedFlavourDoc
import com.bananabot.app.data.model.SnippetCommentDoc
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.SnippetTopic
import com.bananabot.app.data.model.WeeklyPeelRecap
import com.bananabot.app.data.remote.FirebaseRestDataSource
import com.bananabot.app.domain.safety.SafetyGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonPrimitive
import java.time.Instant
import java.util.UUID

/**
 * Coordinates Snippets, Meme Zone, Snideos, Scrapbook, Flavours, Profiles, Blocks/Mutes,
 * Moderation Reports, and House Personas across local persistent storage & Firestore REST.
 */
class CommunityRepository(
    private val store: PreferencesStore,
    private val firebase: FirebaseRestDataSource
) {
    private val usernameRegex = Regex("""^[a-z0-9_]{3,20}$""")
    private val personaHandleRegex = Regex("""^[a-z0-9_]{3,20}$""")

    suspend fun loadSnapshot(): StoredCommunitySnapshot = withContext(Dispatchers.IO) {
        val local = store.loadCommunitySnapshot()
        val personas = if (local.housePersonas.isEmpty()) STARTER_HOUSE_PERSONAS else local.housePersonas
        local.copy(housePersonas = personas)
    }

    suspend fun syncRemoteFeedIfConfigured(authUser: AuthUser?): StoredCommunitySnapshot = withContext(Dispatchers.IO) {
        val local = loadSnapshot()
        if (!firebase.isConfigured) return@withContext local
        val remoteSnippets = firebase.fetchPublicSnippets(authUser).getOrNull()
        val remotePersonas = firebase.fetchHousePersonas(authUser).getOrNull()
        val mergedSnippets = if (remoteSnippets != null) {
            val remoteIds = remoteSnippets.map { it.id }.toSet()
            remoteSnippets + local.snippets.filterNot { it.id in remoteIds }
        } else {
            local.snippets
        }
        val mergedPersonas = if (!remotePersonas.isNullOrEmpty()) {
            val ids = remotePersonas.map { it.id }.toSet()
            remotePersonas + STARTER_HOUSE_PERSONAS.filterNot { it.id in ids }
        } else {
            local.housePersonas
        }
        val updated = local.copy(snippets = mergedSnippets, housePersonas = mergedPersonas)
        store.saveCommunitySnapshot(updated)
        updated
    }

    suspend fun publishSnippetOrMeme(
        kind: String,
        content: String,
        topic: SnippetTopic,
        authorProfile: PublicProfile,
        persona: HousePersonaDoc?,
        showPersonaBadge: Boolean,
        personaBadgeLabel: String,
        imageDataUrl: String?,
        imageAlt: String?,
        videoDataUrl: String?,
        videoMimeType: String?,
        videoDurationSec: Double?,
        videoBytes: Int?,
        markAsDemo: Boolean,
        authUser: AuthUser?
    ): Result<SnippetDoc> = withContext(Dispatchers.IO) {
        val safetyErr = SafetyGuard.inspectCommunityText(content)
        if (safetyErr != null) {
            return@withContext Result.failure(IllegalArgumentException(safetyErr))
        }
        val trimmed = content.trim()
        if (trimmed.isEmpty() && imageDataUrl == null && videoDataUrl == null) {
            return@withContext Result.failure(IllegalArgumentException("Write something or attach a photo/snideo first."))
        }
        if (trimmed.length > 280) {
            return@withContext Result.failure(IllegalArgumentException("Max 280 characters."))
        }

        val now = Instant.now().toString()
        val id = "${kind}_${UUID.randomUUID().toString().take(12)}"
        val doc = SnippetDoc(
            id = id,
            kind = kind,
            authorId = authorProfile.uid,
            authorUsername = authorProfile.username,
            authorDisplayName = authorProfile.displayName,
            isPersonaPost = persona != null,
            personaId = persona?.id,
            displayAuthorName = persona?.displayName,
            displayAuthorHandle = persona?.handle,
            displayAuthorAvatar = persona?.avatar,
            displayAuthorColor = persona?.color,
            showPersonaBadge = persona != null && showPersonaBadge,
            personaBadgeLabel = if (persona != null && showPersonaBadge) personaBadgeLabel.ifBlank { "Zine Crew" } else null,
            content = trimmed,
            topic = topic.id,
            imageDataUrl = imageDataUrl,
            imageAlt = imageAlt?.trim()?.take(140),
            videoDataUrl = videoDataUrl,
            videoMimeType = videoMimeType,
            videoDurationSec = videoDurationSec,
            videoBytes = videoBytes,
            status = "active",
            isDemo = markAsDemo && (authUser?.isAdmin == true),
            createdAt = now,
            updatedAt = now
        )

        val snap = loadSnapshot()
        val updated = snap.copy(snippets = listOf(doc) + snap.snippets)
        store.saveCommunitySnapshot(updated)

        if (firebase.isConfigured && authUser != null) {
            firebase.upsertDocumentFields(
                collectionPath = "snippets",
                docId = id,
                fields = buildMap {
                    put("kind", JsonPrimitive(doc.kind))
                    put("authorId", JsonPrimitive(doc.authorId))
                    put("authorUsername", JsonPrimitive(doc.authorUsername))
                    put("authorDisplayName", JsonPrimitive(doc.authorDisplayName))
                    put("content", JsonPrimitive(doc.content))
                    put("topic", JsonPrimitive(doc.topic))
                    put("status", JsonPrimitive(doc.status))
                    put("isDemo", JsonPrimitive(doc.isDemo))
                    put("createdAt", JsonPrimitive(doc.createdAt))
                    put("updatedAt", JsonPrimitive(doc.updatedAt))
                },
                authUser = authUser
            )
        }
        Result.success(doc)
    }

    suspend fun toggleReaction(snippetId: String, uid: String, type: String): SnippetDoc? = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        var target: SnippetDoc? = null
        val updatedList = snap.snippets.map { s ->
            if (s.id != snippetId) s
            else {
                val next = when (type) {
                    "like" -> {
                        val has = uid in s.likedByUids
                        val nextUids = if (has) s.likedByUids - uid else s.likedByUids + uid
                        s.copy(likedByUids = nextUids, likeCount = nextUids.size)
                    }
                    "banana" -> {
                        val has = uid in s.stampedBananaByUids
                        val nextUids = if (has) s.stampedBananaByUids - uid else s.stampedBananaByUids + uid
                        s.copy(stampedBananaByUids = nextUids, stampBananaCount = nextUids.size)
                    }
                    "fire" -> {
                        val has = uid in s.stampedFireByUids
                        val nextUids = if (has) s.stampedFireByUids - uid else s.stampedFireByUids + uid
                        s.copy(stampedFireByUids = nextUids, stampFireCount = nextUids.size)
                    }
                    "mindblown" -> {
                        val has = uid in s.stampedMindblownByUids
                        val nextUids = if (has) s.stampedMindblownByUids - uid else s.stampedMindblownByUids + uid
                        s.copy(stampedMindblownByUids = nextUids, stampMindblownCount = nextUids.size)
                    }
                    else -> s
                }
                target = next
                next
            }
        }
        store.saveCommunitySnapshot(snap.copy(snippets = updatedList))
        target
    }

    suspend fun editSnippetContent(snippetId: String, newText: String): Result<SnippetDoc> = withContext(Dispatchers.IO) {
        val err = SafetyGuard.inspectCommunityText(newText)
        if (err != null) return@withContext Result.failure(IllegalArgumentException(err))
        val trimmed = newText.trim()
        if (trimmed.isBlank() || trimmed.length > 280) {
            return@withContext Result.failure(IllegalArgumentException("Text must be 1–280 characters."))
        }
        val snap = loadSnapshot()
        var found: SnippetDoc? = null
        val updated = snap.snippets.map { s ->
            if (s.id == snippetId) {
                found = s.copy(content = trimmed, updatedAt = Instant.now().toString())
                found!!
            } else s
        }
        store.saveCommunitySnapshot(snap.copy(snippets = updated))
        found?.let { Result.success(it) } ?: Result.failure(IllegalStateException("Snippet not found"))
    }

    suspend fun deleteSnippet(snippetId: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(
            snap.copy(
                snippets = snap.snippets.filterNot { it.id == snippetId },
                comments = snap.comments.filterNot { it.snippetId == snippetId }
            )
        )
    }

    suspend fun setSnippetVisibility(snippetId: String, status: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(
            snap.copy(snippets = snap.snippets.map { if (it.id == snippetId) it.copy(status = status) else it })
        )
    }

    suspend fun toggleSnippetDemo(snippetId: String, isDemo: Boolean) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(
            snap.copy(snippets = snap.snippets.map { if (it.id == snippetId) it.copy(isDemo = isDemo) else it })
        )
    }

    suspend fun addComment(
        snippetId: String,
        author: PublicProfile,
        content: String
    ): Result<SnippetCommentDoc> = withContext(Dispatchers.IO) {
        val err = SafetyGuard.inspectCommunityText(content)
        if (err != null) return@withContext Result.failure(IllegalArgumentException(err))
        val trimmed = content.trim()
        if (trimmed.isEmpty() || trimmed.length > 220) {
            return@withContext Result.failure(IllegalArgumentException("Reply must be 1–220 characters."))
        }
        val doc = SnippetCommentDoc(
            id = "cmt_${UUID.randomUUID().toString().take(10)}",
            snippetId = snippetId,
            authorId = author.uid,
            authorUsername = author.username,
            authorDisplayName = author.displayName,
            content = trimmed,
            status = "active",
            createdAt = Instant.now().toString()
        )
        val snap = loadSnapshot()
        val updatedSnippets = snap.snippets.map { s ->
            if (s.id == snippetId) s.copy(commentCount = s.commentCount + 1) else s
        }
        store.saveCommunitySnapshot(snap.copy(snippets = updatedSnippets, comments = snap.comments + doc))
        Result.success(doc)
    }

    suspend fun saveScrapbookItem(item: ScrapbookItemDoc) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        val filtered = snap.scrapbook.filterNot { it.id == item.id }
        store.saveCommunitySnapshot(snap.copy(scrapbook = listOf(item) + filtered))
    }

    suspend fun removeScrapbookItem(id: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(snap.copy(scrapbook = snap.scrapbook.filterNot { it.id == id }))
    }

    suspend fun clearAllScrapbook(uid: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(snap.copy(scrapbook = snap.scrapbook.filterNot { it.uid == uid }))
    }

    suspend fun saveCustomFlavour(doc: FlavourDoc) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        val filtered = snap.myFlavours.filterNot { it.id == doc.id }
        store.saveCommunitySnapshot(snap.copy(myFlavours = listOf(doc) + filtered))
    }

    suspend fun deleteCustomFlavour(id: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(
            snap.copy(
                myFlavours = snap.myFlavours.filterNot { it.id == id },
                sharedFlavours = snap.sharedFlavours.filterNot { it.sourceFlavourId == id }
            )
        )
    }

    suspend fun shareFlavourToCommunity(flavour: FlavourDoc, profile: PublicProfile): SharedFlavourDoc =
        withContext(Dispatchers.IO) {
            val shared = SharedFlavourDoc(
                id = "shared_${flavour.id}",
                sourceFlavourId = flavour.id,
                name = flavour.name,
                instructions = flavour.instructions,
                creatorUid = profile.uid,
                creatorUsername = profile.username,
                creatorDisplayName = profile.displayName,
                status = "active",
                createdAt = Instant.now().toString(),
                updatedAt = Instant.now().toString()
            )
            val snap = loadSnapshot()
            val filtered = snap.sharedFlavours.filterNot { it.sourceFlavourId == flavour.id }
            store.saveCommunitySnapshot(snap.copy(sharedFlavours = listOf(shared) + filtered))
            shared
        }

    suspend fun removeSharedFlavour(sharedId: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(snap.copy(sharedFlavours = snap.sharedFlavours.filterNot { it.id == sharedId }))
    }

    suspend fun saveProfileAndAccount(
        profile: PublicProfile,
        account: PrivateAccount
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val cleanUsername = profile.username.trim().lowercase()
        if (!usernameRegex.matches(cleanUsername) || cleanUsername in RESERVED_USERNAMES) {
            return@withContext Result.failure(
                IllegalArgumentException("Username must be 3–20 lowercase letters, numbers, or _ (no reserved names).")
            )
        }
        val snap = loadSnapshot()
        val collision = snap.profiles.any { it.username == cleanUsername && it.uid != profile.uid }
        if (collision) {
            return@withContext Result.failure(IllegalArgumentException("@$cleanUsername is already taken."))
        }
        val finalProfile = profile.copy(username = cleanUsername)
        val nextProfiles = snap.profiles.filterNot { it.uid == finalProfile.uid } + finalProfile
        store.saveCommunitySnapshot(snap.copy(profiles = nextProfiles))
        store.savePrivateAccount(account)
        Result.success(Unit)
    }

    suspend fun saveHousePersona(persona: HousePersonaDoc): Result<List<HousePersonaDoc>> = withContext(Dispatchers.IO) {
        val handle = persona.handle.trim().lowercase().replace(Regex("""[^a-z0-9_]"""), "_")
        if (!personaHandleRegex.matches(handle)) {
            return@withContext Result.failure(IllegalArgumentException("Handle must be 3–20 chars (a-z, 0-9, _)."))
        }
        if (persona.displayName.isBlank() || persona.displayName.length > 40) {
            return@withContext Result.failure(IllegalArgumentException("Display name must be 1–40 characters."))
        }
        val clean = persona.copy(
            displayName = persona.displayName.trim().take(40),
            handle = handle,
            bio = persona.bio.trim().take(160),
            badgeLabel = persona.badgeLabel.trim().take(20)
        )
        val snap = loadSnapshot()
        val next = snap.housePersonas.filterNot { it.id == clean.id } + clean
        store.saveCommunitySnapshot(snap.copy(housePersonas = next))
        Result.success(next)
    }

    suspend fun deleteHousePersona(id: String): List<HousePersonaDoc> = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        val next = snap.housePersonas.filterNot { it.id == id }
        store.saveCommunitySnapshot(snap.copy(housePersonas = next))
        next
    }

    suspend fun blockOrMute(uid: String, username: String, isBlock: Boolean, remove: Boolean) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        if (isBlock) {
            val next = if (remove) snap.blocks.filterNot { it.blockedUid == uid }
            else snap.blocks.filterNot { it.blockedUid == uid } + BlockedUserEntry(uid, username)
            store.saveCommunitySnapshot(snap.copy(blocks = next))
        } else {
            val next = if (remove) snap.mutes.filterNot { it.mutedUid == uid }
            else snap.mutes.filterNot { it.mutedUid == uid } + MutedUserEntry(uid, username)
            store.saveCommunitySnapshot(snap.copy(mutes = next))
        }
    }

    suspend fun submitReport(
        reporter: PublicProfile,
        targetType: String,
        targetId: String,
        snippetId: String?,
        targetAuthorId: String,
        targetUsername: String,
        reason: ReportReason,
        details: String
    ): ModerationReportDoc = withContext(Dispatchers.IO) {
        val doc = ModerationReportDoc(
            id = "rep_${UUID.randomUUID().toString().take(10)}",
            reporterUid = reporter.uid,
            reporterUsername = reporter.username,
            targetType = targetType,
            targetId = targetId,
            snippetId = snippetId,
            targetAuthorId = targetAuthorId,
            targetUsername = targetUsername,
            reason = reason.id,
            details = details.trim().take(500),
            status = "open",
            createdAt = Instant.now().toString()
        )
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(snap.copy(reports = listOf(doc) + snap.reports))
        doc
    }

    suspend fun updateReportStatus(reportId: String, status: String) = withContext(Dispatchers.IO) {
        val snap = loadSnapshot()
        store.saveCommunitySnapshot(
            snap.copy(reports = snap.reports.map { if (it.id == reportId) it.copy(status = status) else it })
        )
    }

    fun buildWeeklyPeelRecap(snap: StoredCommunitySnapshot): WeeklyPeelRecap {
        val active = snap.snippets.filter { it.status == "active" && it.kind == "snippet" }
        val top = active.sortedByDescending {
            it.likeCount + it.stampBananaCount + it.stampFireCount + it.stampMindblownCount + it.commentCount
        }.take(5)
        val mostActiveTopicId = active.groupingBy { it.topic }.eachCount().maxByOrNull { it.value }?.key
        val optInMembers = snap.profiles.filter { it.status == "active" && it.weeklyPeelOptIn }.take(8)
        return WeeklyPeelRecap(
            weekLabel = "This Week's Zine Peel",
            totalSnippetsThisWeek = active.size,
            topSnippets = top,
            mostActiveBunch = mostActiveTopicId?.let { SnippetTopic.fromId(it) },
            spotlightMembers = optInMembers
        )
    }
}
