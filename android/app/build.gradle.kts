import java.util.Properties

plugins { id("com.android.application") }

// The signing key lives outside this repo. Android only accepts updates signed with the same key.
val signing = Properties().apply {
    val file = rootProject.file("../../../_signing-keys/trex_game/signing.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "io.github.edwinaby.trexrunner"
    compileSdk { version = release(36) { minorApiLevel = 1 } }

    defaultConfig {
        applicationId = "io.github.edwinaby.trexrunner"
        minSdk = 26
        targetSdk = 36
        versionCode = 4 // raise by one for every release
        versionName = "2.2"
    }
    if (!signing.isEmpty) {
        signingConfigs.create("release") {
            storeFile = rootProject.file("../../../_signing-keys/trex_game/release.jks")
            storePassword = signing.getProperty("password")
            keyAlias = "trex"
            keyPassword = signing.getProperty("password")
        }
    }
    buildTypes {
        release { signingConfig = signingConfigs.findByName("release") }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// Copy the web game into the app on every build, so there is only one copy of the source
abstract class CopyGame : DefaultTask() {
    @get:InputFiles abstract val game: ConfigurableFileCollection
    @get:Internal abstract val root: DirectoryProperty
    @get:OutputDirectory abstract val output: DirectoryProperty
    @get:Inject abstract val files: FileSystemOperations

    @TaskAction
    fun copy() {
        files.sync {
            from(root) { include("index.html", "style.css", "manifest.webmanifest", "js/**", "vendor/**", "icons/**") }
            into(output)
        }
    }
}

val copyGame = tasks.register<CopyGame>("copyGame") {
    val web = rootProject.layout.projectDirectory.dir("..")
    root.set(web)
    game.from(web.file("index.html"), web.file("style.css"), web.file("manifest.webmanifest"), web.dir("js"), web.dir("vendor"), web.dir("icons"))
}

androidComponents.onVariants { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(copyGame, CopyGame::output)
}
