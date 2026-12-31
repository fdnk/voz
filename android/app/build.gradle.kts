plugins { id("com.android.application") }

// `gradle bundleRelease` arma la versión para Google Play; `assembleRelease`, el APK de prueba para GitHub. Van por separado.
val paraPlay = gradle.startParameter.taskNames.any { it.substringAfterLast(':') in listOf("bundle", "bundleRelease") }
// Corrida de GitHub y reintento: sube siempre, aun al repetir una corrida. Si se renombra android.yml la cuenta vuelve a 1 y hay que sumarle una base.
val corrida = System.getenv("GITHUB_RUN_NUMBER")?.toInt(); val intento = System.getenv("GITHUB_RUN_ATTEMPT")?.toInt() ?: 1
// La clave de subida llega sólo por variables de entorno (ver docs/play/pasos.md).
val clave = mapOf("archivo" to "VOZ_CLAVE_ARCHIVO", "contrasena" to "VOZ_CLAVE_CONTRASENA", "alias" to "VOZ_CLAVE_ALIAS").mapValues { (_, v) -> System.getenv(v).orEmpty() }
if (paraPlay) {
    if (clave.values.any { it.isBlank() }) throw GradleException("Falta la clave de subida: el AAB para Google Play no se compila sin ella. Definí VOZ_CLAVE_ARCHIVO, VOZ_CLAVE_CONTRASENA y VOZ_CLAVE_ALIAS (pasos en docs/play/pasos.md).")
    if (!File(clave["archivo"]!!).isFile) throw GradleException("VOZ_CLAVE_ARCHIVO no apunta a un archivo que exista. Tiene que ser una ruta completa.")
    if (File(clave["archivo"]!!).readBytes().contentEquals(file("prueba.keystore").readBytes())) throw GradleException("prueba.keystore es pública: no puede firmar el AAB para Google Play.")
    if (corrida == null) throw GradleException("Falta GITHUB_RUN_NUMBER, que define el versionCode. El AAB para Google Play se compila en GitHub Actions.")
}

android {
    namespace = "dev.fdnk.voz"
    compileSdk = 37
    defaultConfig {
        applicationId = "dev.fdnk.voz"; minSdk = 29; targetSdk = 36
        versionCode = (corrida ?: 0) * 100 + minOf(intento, 99); versionName = if (paraPlay) "1.0" else "0.1.${corrida ?: 0}"
        if (paraPlay) ndk { abiFilters += listOf("arm64-v8a", "x86_64") } // las mismas de los APK; `splits` no vale para el AAB
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    signingConfigs {
        // Clave pública, sólo para versiones de prueba: así una se instala encima de la otra.
        create("prueba") { storeFile = file("prueba.keystore"); storePassword = "android"; keyAlias = "prueba"; keyPassword = "android" }
        if (paraPlay) create("subida") { storeFile = File(clave["archivo"]!!); storePassword = clave["contrasena"]; keyAlias = clave["alias"]; keyPassword = clave["contrasena"] }
    }
    buildTypes {
        getByName("debug") { signingConfig = signingConfigs.getByName("prueba") }
        getByName("release") { signingConfig = signingConfigs.getByName(if (paraPlay) "subida" else "prueba"); isMinifyEnabled = false }
    }
    splits { abi { isEnable = !paraPlay; reset(); include("arm64-v8a", "x86_64"); isUniversalApk = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += "onnx" }
    lint { checkReleaseBuilds = false }
}
// Por si el AAB se pide con otro nombre de tarea (`bR`, por ejemplo): nunca con la clave de prueba.
tasks.matching { it.name == "signReleaseBundle" }.configureEach { val vale = paraPlay; doFirst { if (!vale) throw GradleException("El AAB se compila sólo con `gradle bundleRelease`, para que use la clave de subida.") } }

dependencies {
    implementation("com.microsoft.onnxruntime:onnxruntime-android:1.32.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.activity:activity:1.13.1")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
}
