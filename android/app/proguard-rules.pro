# Keep Kotlinx Serialization generated serializers & models
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** { *** Companion; }
-keepclasseswithmembers class kotlinx.serialization.json.** { kotlinx.serialization.KSerializer serializer(...); }
-keep,includedescriptorclasses class com.bananabot.app.data.model.**$$serializer { *; }
-keepclassmembers class com.bananabot.app.data.model.** {
    *** Companion;
}
-keepclasseswithmembers class com.bananabot.app.data.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep class com.bananabot.app.data.local.StoredChatMessage { *; }
-keep class com.bananabot.app.data.local.StoredChatMessage$$serializer { *; }
-keep class com.bananabot.app.data.local.StoredCommunitySnapshot { *; }
-keep class com.bananabot.app.data.local.StoredCommunitySnapshot$$serializer { *; }
-keep class com.bananabot.app.data.remote.SseEventPayload { *; }
-keep class com.bananabot.app.data.remote.SseEventPayload$$serializer { *; }
-keep class com.bananabot.app.data.remote.FirebaseAuthSignInResponse { *; }
-keep class com.bananabot.app.data.remote.FirebaseAuthSignInResponse$$serializer { *; }
-keep class com.bananabot.app.data.remote.FirestoreErrorInfo { *; }
-keep class com.bananabot.app.data.remote.FirestoreErrorInfo$$serializer { *; }

# OkHttp optional Conscrypt / BouncyCastle warnings
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
