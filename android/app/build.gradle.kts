import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

val keystoreProps = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

val firebaseAppletConfigText: String = run {
    val cfg = rootProject.file("../firebase-applet-config.json")
    if (cfg.exists()) cfg.readText() else ""
}

fun readFirebaseJsonField(field: String): String {
    if (firebaseAppletConfigText.isBlank()) return ""
    val m = Regex(""""$field"\s*:\s*"([^"]*)"""").find(firebaseAppletConfigText)
    return m?.groupValues?.getOrNull(1)?.trim().orEmpty()
}

fun readConfigProp(name: String, defaultValue: String = ""): String {
    val fromLocal = localProps.getProperty(name)
    val fromEnv = System.getenv(name)
    val raw = (fromLocal ?: fromEnv ?: defaultValue).trim()
    return raw.replace("\"", "\\\"")
}

android {
    namespace = "com.bananabot.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.bananabot.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.7.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // Default emulator loopback to BananaBot backend + optional Gemini/Firebase config
        buildConfigField(
            "String",
            "BANANABOT_ENDPOINT",
            "\"${readConfigProp("BANANABOT_ENDPOINT", "http://10.0.2.2:3000/api/chat")}\""
        )
        buildConfigField(
            "String",
            "GEMINI_API_KEY",
            "\"${readConfigProp("GEMINI_API_KEY", "")}\""
        )
        buildConfigField(
            "String",
            "GEMINI_FALLBACK_MODEL",
            "\"${readConfigProp("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash")}\""
        )
        buildConfigField(
            "String",
            "FIREBASE_API_KEY",
            "\"${readConfigProp("FIREBASE_API_KEY", readFirebaseJsonField("apiKey"))}\""
        )
        buildConfigField(
            "String",
            "FIREBASE_PROJECT_ID",
            "\"${readConfigProp("FIREBASE_PROJECT_ID", readFirebaseJsonField("projectId").ifBlank { "yodeling-plateau-b3zd3" })}\""
        )
        buildConfigField(
            "String",
            "FIRESTORE_DATABASE_ID",
            "\"${readConfigProp("FIRESTORE_DATABASE_ID", readFirebaseJsonField("firestoreDatabaseId").ifBlank { "ai-studio-remixbananabot17-80ae364b-6986-4530-a13f-072e9eba3224" })}\""
        )
    }

    signingConfigs {
        val storePath = keystoreProps.getProperty("storeFile") ?: System.getenv("KEYSTORE_PATH")
        if (!storePath.isNullOrBlank()) {
            create("release") {
                storeFile = rootProject.file(storePath)
                storePassword = keystoreProps.getProperty("storePassword") ?: System.getenv("KEYSTORE_PASSWORD") ?: ""
                keyAlias = keystoreProps.getProperty("keyAlias") ?: System.getenv("KEY_ALIAS") ?: ""
                keyPassword = keystoreProps.getProperty("keyPassword") ?: System.getenv("KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfigs.findByName("release")?.let { signingConfig = it }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    bundle {
        abi { enableSplit = true }
        density { enableSplit = true }
        language { enableSplit = true }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)

    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.okhttp)

    debugImplementation(libs.androidx.compose.ui.tooling)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.okhttp.mockwebserver)
}
