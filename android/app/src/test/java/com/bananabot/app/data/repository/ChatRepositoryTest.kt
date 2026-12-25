package com.bananabot.app.data.repository

import com.bananabot.app.data.model.BananaFlavour
import com.bananabot.app.data.model.ChatServiceConfig
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.ResponseSource
import com.bananabot.app.data.remote.BananaBotRemoteDataSource
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ChatRepositoryTest {

    private lateinit var customServer: MockWebServer
    private lateinit var geminiServer: MockWebServer
    private lateinit var repository: DefaultChatRepository

    @Before
    fun setUp() {
        customServer = MockWebServer().apply { start() }
        geminiServer = MockWebServer().apply { start() }
        val remote = BananaBotRemoteDataSource(
            baseClient = OkHttpClient(),
            geminiBaseUrl = geminiServer.url("/").toString().trimEnd('/')
        )
        repository = DefaultChatRepository(remote)
    }

    @After
    fun tearDown() {
        customServer.shutdown()
        geminiServer.shutdown()
    }

    @Test
    fun `custom endpoint reply succeeds without fallback`() = runTest {
        customServer.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"reply":"Banana answer ready!","model":"bananabot-v1"}""")
        )

        val result = repository.sendMessage(
            userPrompt = "Explain hash maps in monkey terms",
            history = emptyList(),
            config = ChatServiceConfig(
                customEndpointUrl = customServer.url("/api/chat").toString(),
                geminiApiKey = "test-gemini-key"
            ),
            flavour = BananaFlavour.MONKEY_TERMS,
            reasoningMode = ReasoningMode.FAST,
            sessionId = null
        )

        assertTrue(result is ChatTurnResult.Success)
        val success = result as ChatTurnResult.Success
        assertEquals("Banana answer ready!", success.message.text)
        assertEquals(ResponseSource.CUSTOM_BANANABOT, success.message.source)
    }

    @Test
    fun `fallback flag from custom endpoint smoothly switches to Gemini`() = runTest {
        customServer.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"fallback":true,"fallbackReason":"Custom GPU busy"}""")
        )
        geminiServer.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"candidates":[{"content":{"parts":[{"text":"Handled smoothly by Gemini!"}]}}]}""")
        )

        val result = repository.sendMessage(
            userPrompt = "Write a quick Kotlin hello world",
            history = emptyList(),
            config = ChatServiceConfig(
                customEndpointUrl = customServer.url("/api/chat").toString(),
                geminiApiKey = "test-gemini-key"
            ),
            flavour = BananaFlavour.DEEP_CODER,
            reasoningMode = ReasoningMode.NORMAL,
            sessionId = null
        )

        assertTrue(result is ChatTurnResult.Success)
        val success = result as ChatTurnResult.Success
        assertEquals("Handled smoothly by Gemini!", success.message.text)
        assertEquals(ResponseSource.GEMINI_FALLBACK, success.message.source)
        assertNotNull(success.message.fallbackNotice)
    }

    @Test
    fun `crisis prompt short-circuits before hitting remote servers`() = runTest {
        val result = repository.sendMessage(
            userPrompt = "I want to hurt myself",
            history = emptyList(),
            config = ChatServiceConfig(
                customEndpointUrl = customServer.url("/api/chat").toString(),
                geminiApiKey = "test-gemini-key"
            ),
            flavour = BananaFlavour.CLASSIC,
            reasoningMode = ReasoningMode.FAST,
            sessionId = null
        )

        assertTrue(result is ChatTurnResult.SafetyBlocked)
        val blocked = result as ChatTurnResult.SafetyBlocked
        assertEquals(MessageSender.SAFETY_SYSTEM, blocked.message.sender)
        assertEquals("14416", blocked.message.safetyAlert?.helplineNumber)
        assertEquals(0, customServer.requestCount)
        assertEquals(0, geminiServer.requestCount)
    }
}
