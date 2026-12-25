package com.bananabot.app.data.remote

import android.util.Log
import com.bananabot.app.BuildConfig
import com.bananabot.app.data.model.AuthUser
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.KnowledgeBase
import com.bananabot.app.data.model.SnippetCommentDoc
import com.bananabot.app.data.model.SnippetDoc
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

enum class FirestoreOperationType {
    CREATE, UPDATE, DELETE, LIST, GET, WRITE
}

@Serializable
data class FirestoreErrorInfo(
    val error: String,
    val operationType: String,
    val path: String?,
    val userId: String? = null,
    val email: String? = null
)

@Serializable
data class FirebaseAuthSignInResponse(
    val localId: String = "",
    val email: String = "",
    val displayName: String? = null,
    val idToken: String = "",
    val refreshToken: String = "",
    val photoUrl: String? = null
)

/**
 * Firebase Auth REST & Cloud Firestore REST client targeting BananaBot's configured Firebase project
 * (`yodeling-plateau-b3zd3` / DB `ai-studio-remixbananabot17-80ae364b-6986-4530-a13f-072e9eba3224`).
 * Runs all IO off the main thread and logs structured [FirestoreErrorInfo] diagnostics on failures.
 */
class FirebaseRestDataSource(
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()
) {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false
    }

    val isConfigured: Boolean
        get() = BuildConfig.FIREBASE_API_KEY.isNotBlank()

    private fun firestoreDocumentsBase(): String {
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.ifBlank { "yodeling-plateau-b3zd3" }
        val dbId = BuildConfig.FIRESTORE_DATABASE_ID.ifBlank { "(default)" }
        return "https://firestore.googleapis.com/v1/projects/$projectId/databases/$dbId/documents"
    }

    private fun logFirestoreError(
        op: FirestoreOperationType,
        path: String?,
        error: Throwable,
        user: AuthUser?
    ) {
        val info = FirestoreErrorInfo(
            error = error.message ?: "Unknown Firestore error",
            operationType = op.name.lowercase(),
            path = path,
            userId = user?.uid,
            email = user?.email
        )
        Log.e("BananaBotFirestore", "Firestore Error: ${json.encodeToString(info)}")
    }

    suspend fun signInWithEmailPassword(
        email: String,
        password: String,
        createAccount: Boolean = false
    ): Result<AuthUser> = withContext(Dispatchers.IO) {
        val apiKey = BuildConfig.FIREBASE_API_KEY.trim()
        if (apiKey.isBlank()) {
            return@withContext Result.failure(
                IllegalStateException("FIREBASE_API_KEY is empty. Configure it in local.properties or use Guest/Local Zine Mode.")
            )
        }
        val endpoint = if (createAccount) {
            "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$apiKey"
        } else {
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey"
        }
        val payload = """{"email":${json.encodeToString(email.trim())},"password":${json.encodeToString(password)},"returnSecureToken":true}"""
        val req = Request.Builder()
            .url(endpoint)
            .post(payload.toRequestBody(JSON_MEDIA))
            .build()

        runCatching {
            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) error("Auth failed (HTTP ${res.code})")
                val parsed = json.decodeFromString<FirebaseAuthSignInResponse>(raw)
                val isAdmin = parsed.email.equals("dhyey@bananabot.local", ignoreCase = true) ||
                    parsed.email.contains("admin", ignoreCase = true)
                AuthUser(
                    uid = parsed.localId,
                    email = parsed.email,
                    displayName = parsed.displayName?.takeIf { it.isNotBlank() }
                        ?: parsed.email.substringBefore("@"),
                    photoUrl = parsed.photoUrl,
                    idToken = parsed.idToken,
                    isGuest = false,
                    isAdmin = isAdmin
                )
            }
        }
    }

    suspend fun fetchPublicSnippets(
        authUser: AuthUser?,
        limit: Int = 30
    ): Result<List<SnippetDoc>> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(IllegalStateException("Firebase REST key not set"))
        val path = "snippets"
        val url = "${firestoreDocumentsBase()}/$path?pageSize=$limit&orderBy=${URLEncoder.encode("createdAt desc", "UTF-8")}"
        val req = Request.Builder().url(url).apply {
            val token = authUser?.idToken
            if (!token.isNullOrBlank()) header("Authorization", "Bearer $token")
        }.get().build()

        runCatching {
            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val obj = json.parseToJsonElement(raw).jsonObject
                val docs = obj["documents"]?.jsonArray ?: JsonArray(emptyList())
                docs.mapNotNull { docEl -> parseSnippetDocument(docEl.jsonObject) }
            }
        }.onFailure { err ->
            logFirestoreError(FirestoreOperationType.LIST, path, err, authUser)
        }
    }

    suspend fun upsertDocumentFields(
        collectionPath: String,
        docId: String,
        fields: Map<String, JsonElement>,
        authUser: AuthUser?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.success(Unit)
        val fullPath = "$collectionPath/$docId"
        val url = "${firestoreDocumentsBase()}/$fullPath"
        val firestoreFields = fields.mapValues { (_, v) -> toFirestoreValue(v) }
        val bodyObj = JsonObject(mapOf("fields" to JsonObject(firestoreFields)))
        val req = Request.Builder()
            .url(url)
            .patch(json.encodeToString(JsonElement.serializer(), bodyObj).toRequestBody(JSON_MEDIA))
            .apply {
                val token = authUser?.idToken
                if (!token.isNullOrBlank()) header("Authorization", "Bearer $token")
            }
            .build()

        runCatching {
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
            }
        }.onFailure { err ->
            logFirestoreError(FirestoreOperationType.WRITE, fullPath, err, authUser)
        }
    }

    suspend fun fetchHousePersonas(authUser: AuthUser?): Result<List<HousePersonaDoc>> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(IllegalStateException("Firebase REST key not set"))
        val path = "housePersonas"
        val url = "${firestoreDocumentsBase()}/$path?pageSize=50"
        val req = Request.Builder().url(url).apply {
            val token = authUser?.idToken
            if (!token.isNullOrBlank()) header("Authorization", "Bearer $token")
        }.get().build()

        runCatching {
            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val obj = json.parseToJsonElement(raw).jsonObject
                val docs = obj["documents"]?.jsonArray ?: JsonArray(emptyList())
                docs.mapNotNull { docEl ->
                    val d = docEl.jsonObject
                    val id = d["name"]?.jsonPrimitive?.contentOrNull?.substringAfterLast("/") ?: return@mapNotNull null
                    val f = d["fields"]?.jsonObject ?: return@mapNotNull null
                    HousePersonaDoc(
                        id = id,
                        displayName = f.str("displayName") ?: "Zine Crew",
                        handle = f.str("handle") ?: id,
                        avatar = f.str("avatar") ?: "classic",
                        color = f.str("color") ?: "#F5CE42",
                        bio = f.str("bio") ?: "",
                        badgeLabel = f.str("badgeLabel") ?: "Zine Crew",
                        showBadge = f.bool("showBadge") ?: true,
                        active = f.bool("active") ?: true,
                        isStarter = f.bool("isStarter") ?: false
                    )
                }
            }
        }.onFailure { err ->
            logFirestoreError(FirestoreOperationType.LIST, path, err, authUser)
        }
    }

    private fun parseSnippetDocument(doc: JsonObject): SnippetDoc? {
        val id = doc["name"]?.jsonPrimitive?.contentOrNull?.substringAfterLast("/") ?: return null
        val f = doc["fields"]?.jsonObject ?: return null
        return SnippetDoc(
            id = id,
            kind = f.str("kind") ?: "snippet",
            authorId = f.str("authorId") ?: return null,
            authorUsername = f.str("authorUsername") ?: "member",
            authorDisplayName = f.str("authorDisplayName") ?: "Member",
            isPersonaPost = f.bool("isPersonaPost") ?: false,
            personaId = f.str("personaId"),
            displayAuthorName = f.str("displayAuthorName"),
            displayAuthorHandle = f.str("displayAuthorHandle"),
            displayAuthorAvatar = f.str("displayAuthorAvatar"),
            displayAuthorColor = f.str("displayAuthorColor"),
            showPersonaBadge = f.bool("showPersonaBadge") ?: false,
            personaBadgeLabel = f.str("personaBadgeLabel"),
            content = f.str("content") ?: "",
            topic = f.str("topic") ?: "random",
            imageDataUrl = f.str("imageDataUrl"),
            imageAlt = f.str("imageAlt"),
            videoDataUrl = f.str("videoDataUrl"),
            videoMimeType = f.str("videoMimeType"),
            videoDurationSec = f.dbl("videoDurationSec"),
            videoBytes = f.intVal("videoBytes"),
            status = f.str("status") ?: "active",
            isDemo = f.bool("isDemo") ?: false,
            likeCount = f.intVal("likeCount") ?: 0,
            commentCount = f.intVal("commentCount") ?: 0,
            stampBananaCount = f.intVal("stampBananaCount") ?: 0,
            stampFireCount = f.intVal("stampFireCount") ?: 0,
            stampMindblownCount = f.intVal("stampMindblownCount") ?: 0,
            likedByUids = f.strList("likedByUids"),
            stampedBananaByUids = f.strList("stampedBananaByUids"),
            stampedFireByUids = f.strList("stampedFireByUids"),
            stampedMindblownByUids = f.strList("stampedMindblownByUids"),
            createdAt = f.str("createdAt") ?: "",
            updatedAt = f.str("updatedAt") ?: ""
        )
    }

    private fun JsonObject.str(key: String): String? =
        this[key]?.jsonObject?.get("stringValue")?.jsonPrimitive?.contentOrNull

    private fun JsonObject.bool(key: String): Boolean? =
        this[key]?.jsonObject?.get("booleanValue")?.jsonPrimitive?.booleanOrNull

    private fun JsonObject.intVal(key: String): Int? =
        this[key]?.jsonObject?.get("integerValue")?.jsonPrimitive?.contentOrNull?.toIntOrNull()

    private fun JsonObject.dbl(key: String): Double? =
        this[key]?.jsonObject?.get("doubleValue")?.jsonPrimitive?.doubleOrNull

    private fun JsonObject.strList(key: String): List<String> =
        this[key]?.jsonObject?.get("arrayValue")?.jsonObject?.get("values")?.jsonArray
            ?.mapNotNull { it.jsonObject["stringValue"]?.jsonPrimitive?.contentOrNull }
            ?: emptyList()

    private fun toFirestoreValue(el: JsonElement): JsonObject = when (el) {
        is JsonPrimitive -> when {
            el.isString -> JsonObject(mapOf("stringValue" to el))
            el.booleanOrNull != null -> JsonObject(mapOf("booleanValue" to JsonPrimitive(el.booleanOrNull)))
            el.intOrNull != null -> JsonObject(mapOf("integerValue" to JsonPrimitive(el.intOrNull.toString())))
            el.doubleOrNull != null -> JsonObject(mapOf("doubleValue" to JsonPrimitive(el.doubleOrNull)))
            else -> JsonObject(mapOf("nullValue" to JsonPrimitive(null)))
        }
        is JsonArray -> JsonObject(
            mapOf("arrayValue" to JsonObject(mapOf("values" to JsonArray(el.map { toFirestoreValue(it) }))))
        )
        else -> JsonObject(mapOf("nullValue" to JsonPrimitive(null)))
    }

    companion object {
        private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }
}
