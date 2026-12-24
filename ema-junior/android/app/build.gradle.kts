import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val local = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun configValue(env: String, localKey: String, fallback: String): String =
    System.getenv(env)?.takeIf { it.isNotBlank() }
        ?: local.getProperty(localKey)?.takeIf { it.isNotBlank() }
        ?: fallback

val juniorSupabaseUrl = configValue(
    "JUNIOR_SUPABASE_URL", "junior.supabase.url",
    "https://slfvjrekgomgilbbiyed.supabase.co"
)
val juniorSupabaseKey = configValue(
    "JUNIOR_SUPABASE_ANON_KEY", "junior.supabase.anon_key",
    "sb_publishable_iIcseg4lJ876pwpixiRVsQ_RazqY8Cp"
)

android {
    namespace = "com.ema.junior"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.ema.junior"
        minSdk = 26
        targetSdk = 35
        versionCode = 4
        versionName = "0.2.0-alpha"
        buildConfigField("String", "SUPABASE_URL", "\"$juniorSupabaseUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"$juniorSupabaseKey\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    packaging { resources.excludes += "/META-INF/{AL2.0,LGPL2.1}" }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.camera:camera-camera2:1.4.1")
    implementation("androidx.camera:camera-lifecycle:1.4.1")
    implementation("androidx.camera:camera-view:1.4.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.google.mlkit:face-detection:16.1.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
