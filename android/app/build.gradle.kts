plugins { id("com.android.application") }

android {
    namespace = "dev.fdnk.voz"
    compileSdk = 37
    defaultConfig {
        applicationId = "dev.fdnk.voz"; minSdk = 29; targetSdk = 36
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt(); versionName = "0.1.$versionCode"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    // Clave sólo para versiones de prueba, así una se instala encima de la otra. La de publicación será otra y nunca va en el repositorio.
    signingConfigs { create("prueba") { storeFile = file("prueba.keystore"); storePassword = "android"; keyAlias = "prueba"; keyPassword = "android" } }
    buildTypes {
        getByName("debug") { signingConfig = signingConfigs.getByName("prueba") }
        getByName("release") { signingConfig = signingConfigs.getByName("prueba"); isMinifyEnabled = false }
    }
    splits { abi { isEnable = true; reset(); include("arm64-v8a", "x86_64"); isUniversalApk = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += "onnx" }
    lint { checkReleaseBuilds = false }
}

dependencies {
    implementation("com.microsoft.onnxruntime:onnxruntime-android:1.32.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.activity:activity:1.13.1")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
}
