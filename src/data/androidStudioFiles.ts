export interface AndroidTemplateFile {
  id: string;
  filename: string;
  path: string;
  language: string;
  summary: string;
  content: string;
}

export const ANDROID_STUDIO_FILES: AndroidTemplateFile[] = [
  {
    id: 'gradle',
    filename: 'build.gradle.kts',
    path: 'app/build.gradle.kts',
    language: 'kotlin',
    summary: 'Module Gradle dependencies for Jetpack Compose, Maps Compose, CameraX, Location, and Firebase Firestore.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.gms.google-services")
    id("com.google.android.libraries.mapsplatform.secrets-gradle-plugin")
}

android {
    namespace = "com.roadwatch.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.roadwatch.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.01.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    // Google Maps SDK for Android & Compose
    implementation("com.google.android.gms:play-services-maps:19.0.0")
    implementation("com.google.maps.android:maps-compose:6.4.1")
    implementation("com.google.android.gms:play-services-location:21.3.0")

    // CameraX for on-site damage capture
    implementation("androidx.camera:camera-core:1.4.1")
    implementation("androidx.camera:camera-camera2:1.4.1")
    implementation("androidx.camera:camera-lifecycle:1.4.1")
    implementation("androidx.camera:camera-view:1.4.1")

    // Firebase BoM (Auth + Cloud Firestore)
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")
}
`,
  },
  {
    id: 'manifest',
    filename: 'AndroidManifest.xml',
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    summary: 'Declares location, camera, and internet permissions plus the Secrets Gradle placeholder for Maps API key.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.CAMERA" />

    <uses-feature
        android:name="android.hardware.camera"
        android:required="false" />

    <application
        android:name=".RoadWatchApp"
        android:allowBackup="true"
        android:label="RoadWatch"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.Light.NoActionBar">

        <!-- Set MAPS_API_KEY in local.properties (never commit real keys) -->
        <meta-data
            android:name="com.google.android.geo.API_KEY"
            android:value="\${MAPS_API_KEY}" />

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    id: 'models',
    filename: 'HazardModels.kt',
    path: 'app/src/main/java/com/roadwatch/app/model/HazardModels.kt',
    language: 'kotlin',
    summary: 'Kotlin data classes and enums synchronized verbatim with the Firestore blueprint and security rules.',
    content: `package com.roadwatch.app.model

import com.google.firebase.Timestamp

enum class HazardCategory(val wireValue: String, val label: String) {
    POTHOLE("pothole", "Pothole"),
    CRACKING("cracking", "Surface Cracking"),
    FLOODING("flooding", "Standing Water"),
    DEBRIS("debris", "Road Debris"),
    MANHOLE("manhole", "Sunken Manhole"),
    OTHER("other", "Other Hazard");

    companion object {
        fun fromWire(value: String?): HazardCategory =
            entries.firstOrNull { it.wireValue == value } ?: OTHER
    }
}

enum class HazardSeverity(val wireValue: String, val label: String, val colorHex: Long) {
    LOW("low", "Low", 0xFF047857),
    MODERATE("moderate", "Moderate", 0xFFA16207),
    HIGH("high", "High", 0xFFC2410C),
    CRITICAL("critical", "Critical", 0xFFB91C1C);

    companion object {
        fun fromWire(value: String?): HazardSeverity =
            entries.firstOrNull { it.wireValue == value } ?: MODERATE
    }
}

enum class HazardStatus(val wireValue: String, val label: String) {
    REPORTED("reported", "Reported"),
    VERIFIED("verified", "Verified"),
    IN_PROGRESS("in_progress", "In Progress"),
    RESOLVED("resolved", "Resolved");

    companion object {
        fun fromWire(value: String?): HazardStatus =
            entries.firstOrNull { it.wireValue == value } ?: REPORTED
    }
}

data class HazardReport(
    val id: String = "",
    val reporterId: String = "",
    val reporterName: String = "",
    val title: String = "",
    val description: String = "",
    val category: String = HazardCategory.POTHOLE.wireValue,
    val severity: String = HazardSeverity.MODERATE.wireValue,
    val status: String = HazardStatus.REPORTED.wireValue,
    val lat: Double = 0.0,
    val lng: Double = 0.0,
    val locationNote: String = "",
    val photoKey: String = "none",
    val isPublic: Boolean = true,
    val confirmationCount: Long = 0,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)
`,
  },
  {
    id: 'repository',
    filename: 'HazardRepository.kt',
    path: 'app/src/main/java/com/roadwatch/app/data/HazardRepository.kt',
    language: 'kotlin',
    summary: 'Firestore repository matching the named database ID, validation limits, and atomic confirmation batches.',
    content: `package com.roadwatch.app.data

import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.firestore
import com.roadwatch.app.model.HazardReport
import kotlinx.coroutines.tasks.await

class HazardRepository(
    private val db: FirebaseFirestore = Firebase.firestore("ai-studio-0895add6-a0fd-4ae9-8f36-2c19adb36f11"),
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    private val reportsRef = db.collection("reports")

    suspend fun fetchPublicReports(maxItems: Long = 50): List<HazardReport> {
        val snapshot = reportsRef
            .whereEqualTo("isPublic", true)
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(maxItems)
            .get()
            .await()

        return snapshot.documents.mapNotNull { doc ->
            doc.toObject(HazardReport::class.java)?.copy(id = doc.id)
        }
    }

    suspend fun submitReport(
        title: String,
        description: String,
        category: String,
        severity: String,
        lat: Double,
        lng: Double,
        locationNote: String,
        photoKey: String
    ): Result<String> = runCatching {
        val user = auth.currentUser ?: error("Sign in required before submitting a report.")
        require(title.trim().length in 3..100) { "Title must be 3-100 characters." }
        require(description.trim().length in 5..800) { "Description must be 5-800 characters." }
        require(locationNote.trim().length in 2..140) { "Location note must be 2-140 characters." }
        require(lat in 6.5..37.5 && lng in 68.0..97.5) { "Reports are restricted to India." }

        val docRef = reportsRef.document()
        val payload = hashMapOf(
            "reporterId" to user.uid,
            "reporterName" to (user.displayName?.take(80) ?: "Road Reporter"),
            "title" to title.trim(),
            "description" to description.trim(),
            "category" to category,
            "severity" to severity,
            "status" to "reported",
            "lat" to lat,
            "lng" to lng,
            "locationNote" to locationNote.trim(),
            "photoKey" to photoKey,
            "isPublic" to true,
            "confirmationCount" to 0L,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        docRef.set(payload).await()
        docRef.id
    }

    suspend fun toggleConfirmation(report: HazardReport, currentlyConfirmed: Boolean) {
        val user = auth.currentUser ?: return
        val reportDoc = reportsRef.document(report.id)
        val confDoc = reportDoc.collection("confirmations").document(user.uid)
        val nextCount = if (currentlyConfirmed) {
            (report.confirmationCount - 1L).coerceAtLeast(0L)
        } else {
            report.confirmationCount + 1L
        }

        db.runBatch { batch ->
            if (currentlyConfirmed) {
                batch.delete(confDoc)
            } else {
                batch.set(
                    confDoc,
                    mapOf(
                        "userId" to user.uid,
                        "reportId" to report.id,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }
            batch.update(
                reportDoc,
                mapOf(
                    "confirmationCount" to nextCount,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }.await()
    }
}
`,
  },
  {
    id: 'map_screen',
    filename: 'HazardMapScreen.kt',
    path: 'app/src/main/java/com/roadwatch/app/ui/HazardMapScreen.kt',
    language: 'kotlin',
    summary: 'Jetpack Compose GoogleMap screen with severity pins, attribution ID, and tap-to-report pin drop.',
    content: `package com.roadwatch.app.ui

import android.app.Application
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddLocationAlt
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.google.android.gms.maps.MapsApiSettings
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.*
import com.roadwatch.app.model.HazardReport
import com.roadwatch.app.model.HazardSeverity

private val INDIA_BOUNDS = LatLngBounds(
    LatLng(6.5, 68.0),
    LatLng(37.5, 97.5)
)

class RoadWatchApp : Application() {
    override fun onCreate() {
        super.onCreate()
        MapsApiSettings.addInternalUsageAttributionId(
            this,
            "gmp_mcp_codeassist_v1_aistudio"
        )
    }
}

@Composable
fun HazardMapScreen(
    reports: List<HazardReport>,
    initialCenter: LatLng = LatLng(28.6315, 77.2167),
    onReportAt: (LatLng) -> Unit,
    onSelectReport: (HazardReport) -> Unit
) {
    var dropPinMode by remember { mutableStateOf(false) }
    var mapType by remember { mutableStateOf(MapType.HYBRID) }
    val cameraPositionState = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(initialCenter, 5f)
    }

    Box(modifier = Modifier.fillMaxSize()) {
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = cameraPositionState,
            properties = MapProperties(
                mapType = mapType,
                latLngBoundsForCameraTarget = INDIA_BOUNDS,
                minZoomPreference = 4f
            ),
            uiSettings = MapUiSettings(myLocationButtonEnabled = true, zoomControlsEnabled = false),
            onMapClick = { latLng ->
                if (dropPinMode && INDIA_BOUNDS.contains(latLng)) {
                    dropPinMode = false
                    onReportAt(latLng)
                }
            }
        ) {
            reports.forEach { report ->
                val sev = HazardSeverity.fromWire(report.severity)
                val hue = when (sev) {
                    HazardSeverity.CRITICAL -> BitmapDescriptorFactory.HUE_RED
                    HazardSeverity.HIGH -> BitmapDescriptorFactory.HUE_ORANGE
                    HazardSeverity.MODERATE -> BitmapDescriptorFactory.HUE_YELLOW
                    HazardSeverity.LOW -> BitmapDescriptorFactory.HUE_GREEN
                }
                Marker(
                    state = rememberMarkerState(position = LatLng(report.lat, report.lng)),
                    title = report.title,
                    snippet = "\${sev.label} · \${report.locationNote}",
                    icon = BitmapDescriptorFactory.defaultMarker(hue),
                    onInfoWindowClick = { onSelectReport(report) }
                )
            }
        }

        ExtendedFloatingActionButton(
            onClick = { dropPinMode = !dropPinMode },
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(16.dp),
            containerColor = if (dropPinMode) Color(0xFF0F172A) else Color(0xFFC2410C),
            contentColor = Color.White,
            icon = { Icon(Icons.Default.AddLocationAlt, contentDescription = null) },
            text = { Text(if (dropPinMode) "Tap Map to Pin" else "Report Hazard") }
        )
    }
}
`,
  },
  {
    id: 'report_screen',
    filename: 'ReportHazardScreen.kt',
    path: 'app/src/main/java/com/roadwatch/app/ui/ReportHazardScreen.kt',
    language: 'kotlin',
    summary: 'Material 3 hazard submission screen with category/severity selectors, validation, and GPS readout.',
    content: `package com.roadwatch.app.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.google.android.gms.maps.model.LatLng
import com.roadwatch.app.model.HazardCategory
import com.roadwatch.app.model.HazardSeverity

@Composable
fun ReportHazardScreen(
    coords: LatLng,
    onSubmit: (
        title: String,
        description: String,
        category: HazardCategory,
        severity: HazardSeverity,
        locationNote: String
    ) -> Unit,
    onCancel: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var locationNote by remember { mutableStateOf("") }
    var category by remember { mutableStateOf(HazardCategory.POTHOLE) }
    var severity by remember { mutableStateOf(HazardSeverity.HIGH) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Report Road Hazard", style = MaterialTheme.typography.headlineSmall)
        Text(
            text = "GPS: %.5f, %.5f".format(coords.latitude, coords.longitude),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        OutlinedTextField(
            value = title,
            onValueChange = { title = it.take(100) },
            label = { Text("Short Title") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )

        OutlinedTextField(
            value = locationNote,
            onValueChange = { locationNote = it.take(140) },
            label = { Text("Lane or Intersection Note") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )

        OutlinedTextField(
            value = description,
            onValueChange = { description = it.take(800) },
            label = { Text("Inspection Notes") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 3
        )

        Text("Category", style = MaterialTheme.typography.labelLarge)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            HazardCategory.entries.forEach { cat ->
                FilterChip(
                    selected = category == cat,
                    onClick = { category = cat },
                    label = { Text(cat.label) }
                )
            }
        }

        Text("Severity", style = MaterialTheme.typography.labelLarge)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            HazardSeverity.entries.forEach { sev ->
                FilterChip(
                    selected = severity == sev,
                    onClick = { severity = sev },
                    label = { Text(sev.label) }
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            OutlinedButton(onClick = onCancel, modifier = Modifier.weight(1f)) {
                Text("Cancel")
            }
            Button(
                onClick = { onSubmit(title, description, category, severity, locationNote) },
                enabled = title.trim().length >= 3 && description.trim().length >= 5 && locationNote.trim().length >= 2,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFC2410C)),
                modifier = Modifier.weight(1f)
            ) {
                Text("Submit Report")
            }
        }
    }
}
`,
  },
];
