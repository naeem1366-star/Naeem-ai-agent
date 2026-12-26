plugins { id("com.android.application") }

val gamePackageId = System.getenv("GAME_PACKAGE_ID") ?: "com.ema.junior.game"
val gameAppLabel = System.getenv("GAME_APP_LABEL") ?: "EMA Junior Game"
val gameVersionCode = (System.getenv("GAME_VERSION_CODE") ?: "1").toInt()
val keystoreFile = System.getenv("GAME_KEYSTORE_FILE") ?: "game.keystore"
val keystorePassword = System.getenv("GAME_KEYSTORE_PASSWORD") ?: ""
val gameKeyAlias = System.getenv("GAME_KEY_ALIAS") ?: "ema-game"

android {
    namespace = "com.ema.game"
    compileSdk = 35
    defaultConfig {
        applicationId = gamePackageId
        minSdk = 26
        targetSdk = 35
        versionCode = gameVersionCode
        versionName = "1.0.$gameVersionCode"
        manifestPlaceholders["gameAppLabel"] = gameAppLabel
    }
    signingConfigs {
        create("gameRelease") {
            storeFile = file(keystoreFile)
            storePassword = keystorePassword
            keyAlias = gameKeyAlias
            keyPassword = keystorePassword
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("gameRelease")
        }
    }
}
