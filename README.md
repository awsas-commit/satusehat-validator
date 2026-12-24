# satusehat-validator

Periksa payload FHIR SATUSEHAT sebelum dikirim, dan pahami penolakan SATUSEHAT dalam bahasa Indonesia yang sederhana.

Status: rilis awal 0.1.0. Aturan masih bertambah per resource dan use-case, kontribusi sangat diterima.

## Kenapa alat ini ada

Integrasi SATUSEHAT sering gagal bukan karena koneksi, tapi karena payload ditolak: field wajib kosong, kode terminologi tidak dikenal, referensi Encounter belum terdaftar, format tanggal bergeser zona waktu. Penolakan itu baru ketahuan setelah POST ke platform, dan pesan errornya tidak selalu mudah dibaca tim SIMRS.

Alat ini memeriksa payload secara offline sebelum dikirim, lalu menjelaskan setiap masalah dengan lokasi field dan cara perbaikannya. Ia juga bisa membaca respons `OperationOutcome` dari SATUSEHAT dan menerjemahkannya jadi langkah perbaikan.

## Yang diperiksa

- Field wajib FHIR R4 untuk resource inti: Patient, Practitioner, Organization, Location, Encounter, Condition, Observation, Procedure, MedicationRequest, ServiceRequest, DiagnosticReport, AllergyIntolerance, Immunization, Composition, Bundle.
- Nilai enum yang tidak dikenal, misalnya `Encounter.status` di luar daftar FHIR R4.
- Identifier NIK: system Kemenkes dan value 16 digit. Identifier Encounter mengikuti pola system resmi `sys-ids.kemkes.go.id/encounter/{nomor IHS organisasi}`.
- Coding terminologi yang sering salah: Condition memakai ICD-10 dengan format titik yang benar, Procedure memakai ICD-9-CM, Encounter.class memakai ActCode HL7, clinicalStatus hanya nilai yang dikenal.
- Encounter mendalam: diagnosis perlu condition, use, dan rank positif unik; statusHistory perlu period; kunjungan finished perlu period.end.
- Observation mendalam: hasil final perlu nilai, valueQuantity harus angka dan bersatuan, rentang nilai normal tidak terbalik, component wajib punya code.
- Format referensi `Resource/id` dan `urn:uuid:` di dalam Bundle, termasuk referensi yang tidak menunjuk entry mana pun dan referensi yang tertukar tipe resource-nya.
- Bundle transaction/batch: `request.method` dan `request.url` per entry, `fullUrl` unik.
- Tanggal-waktu tanpa zona waktu, period terbalik, tanggal klinis sebelum 3 Juni 2014, birthDate masa depan.
- Field yang umumnya diharapkan alur SATUSEHAT, sebagai peringatan, bukan error. Contohnya `Organization.name`.

Daftar aturan lengkap dengan sumber resminya ada di `docs/RULES.md`.

Setiap temuan ditandai sumbernya: `fhir-r4` untuk aturan spesifikasi HL7 FHIR R4, atau `satusehat-practice` untuk kebiasaan alur SATUSEHAT. Perbedaan ini disengaja. Profil ID Core SATUSEHAT masih working draft, dan payload contoh resmi tidak selalu mengirim semua elemen yang profil tandai wajib, jadi checker ini tidak menolak payload hanya karena profil.

## Yang tidak dilakukan

- Bukan validasi profil ID Core penuh. Untuk itu pakai validator FHIR resmi dengan paket IG ID Core.
- Bukan pengganti validasi platform SATUSEHAT. Payload yang bersih di sini masih bisa ditolak karena data master, terminologi, atau aturan bisnis di sisi server.
- Tidak mengirim data ke mana pun. Semua pemeriksaan lokal dan offline. Jangan masukkan data pasien asli ke issue atau contoh.

Alat ini tidak resmi dan tidak berafiliasi dengan Kementerian Kesehatan RI.

## Pakai

Butuh Node.js 20 atau lebih baru. Tanpa dependensi runtime.

```bash
node ./bin/cli.js examples/encounter-invalid.json
node ./bin/cli.js examples/encounter-valid.json
node ./bin/cli.js --explain examples/operation-outcome.json
node ./bin/cli.js --json payload.json
```

CLI keluar dengan kode 1 bila ada error, jadi bisa dipasang di CI sebelum payload contoh atau fixture integrasi berubah.

Sebagai library:

```js
import { validateResource, explainOperationOutcome } from "satusehat-validator";

const issues = validateResource(payload);
for (const item of issues) {
  console.log(item.severity, item.path, item.message, item.hint);
}

const explained = explainOperationOutcome(operationOutcomeDariSatusehat);
console.log(explained.summary, explained.items);
```

## Pengembangan

```bash
npm test
npm run demo
```

Aturan ada di `src/rules.js`, mesin pemeriksa di `src/index.js`, penjelas OperationOutcome di `src/explain.js`. Setiap aturan baru wajib datang dengan test dan sumbernya: spesifikasi FHIR R4, dokumentasi resmi SATUSEHAT, atau IG ID Core. Aturan dari pengalaman lapangan ditandai `satusehat-practice` dan levelnya peringatan, kecuali ada bukti penolakan platform.

## Roadmap

- Cakupan resource use-case rawat jalan, rawat inap, dan farmasi sesuai dokumentasi SATUSEHAT.
- Pemeriksaan coding terminologi yang sering salah: ICD-10, ICD-9-CM, LOINC, kode kelas Encounter.
- Mode folder untuk memeriksa banyak file fixture sekaligus di CI.
- Contoh integrasi dengan SDK SATUSEHAT yang sudah ada, tanpa menggantikan SDK tersebut.
- Dokumentasi aturan per resource dengan tautan sumber resmi.

## Lisensi

MIT. Lihat `LICENSE`.

## English

Check SATUSEHAT FHIR payloads offline before submitting them and get plain Indonesian explanations of rejection messages. This is an early release (0.1.0). Coverage is expanding by resource and use case, and contributions are welcome.

### Why use it?

Missing fields, unknown codes, unregistered Encounter references and time zone errors can lead to a rejection after a POST. Hospital information system teams may find the response difficult to interpret. The checker identifies the field involved and suggests a fix. It can also turn a SATUSEHAT `OperationOutcome` into practical steps.

### Checks

- Required FHIR R4 fields for Patient, Practitioner, Organization, Location, Encounter, Condition, Observation, Procedure, MedicationRequest, ServiceRequest, DiagnosticReport, AllergyIntolerance, Immunization, Composition and Bundle.
- Unknown enum values, such as an `Encounter.status` outside the FHIR R4 list.
- The Ministry of Health identifier system and a 16-digit value for NIK. Encounter identifier systems follow `sys-ids.kemkes.go.id/encounter/{organisation IHS number}`.
- ICD-10 codes with correct dot placement for Condition, ICD-9-CM for Procedure, HL7 ActCode for Encounter.class and recognised clinicalStatus values.
- Encounter diagnoses with a condition, use and unique positive rank, a period for each statusHistory entry and period.end for finished visits.
- A value for final Observations, numeric valueQuantity with units, correctly ordered reference ranges and a code for each component.
- `Resource/id` and `urn:uuid:` references in Bundles, including unresolved targets and resource type mismatches.
- Unique fullUrl values and a request.method and request.url for each transaction or batch Bundle entry.
- Missing time zones, reversed periods, clinical dates before 3 June 2014 and future birthDate values.
- Warnings for fields commonly expected in SATUSEHAT workflows, such as `Organization.name`.

See `docs/RULES.md` for the rules and their sources. Findings distinguish HL7 FHIR R4 requirements (`fhir-r4`) from workflow conventions (`satusehat-practice`). The SATUSEHAT ID Core profiles are working drafts and official examples sometimes omit elements marked as required. The checker therefore avoids rejecting a payload on profile requirements alone.

### Limitations

- For full ID Core profile validation, use the official FHIR validator with the ID Core IG package.
- SATUSEHAT can still reject a payload because of master data, terminology or server-side business rules.
- Checks run locally without sending data anywhere. Never include real patient data in examples or issues.

This is an unofficial offline pre-flight checker with no affiliation to Indonesia’s Ministry of Health (Kemenkes).

### Usage

Use Node.js 20 or later. There are no runtime dependencies.

```bash
node ./bin/cli.js examples/encounter-invalid.json
node ./bin/cli.js examples/encounter-valid.json
node ./bin/cli.js --explain examples/operation-outcome.json
node ./bin/cli.js --json payload.json
```

The CLI exits with code 1 on errors, so CI can check sample payloads and integration fixtures before changes land.

As a library

```js
import { validateResource, explainOperationOutcome } from "satusehat-validator";

const issues = validateResource(payload);
for (const item of issues) {
  console.log(item.severity, item.path, item.message, item.hint);
}

const explained = explainOperationOutcome(operationOutcomeDariSatusehat);
console.log(explained.summary, explained.items);
```

### Development

```bash
npm test
npm run demo
```

Rules live in `src/rules.js`, the checker in `src/index.js` and the OperationOutcome explainer in `src/explain.js`. Each new rule needs a test and a source from FHIR R4, the official SATUSEHAT documentation or the ID Core IG. Mark field observations as `satusehat-practice` and use warnings unless there is evidence that the platform rejects the payload.

### Roadmap

- Cover outpatient, inpatient and pharmacy resources following SATUSEHAT documentation.
- Extend terminology checks for ICD-10, ICD-9-CM, LOINC and Encounter class codes.
- Check folders of fixtures in CI.
- Provide integration examples with existing SATUSEHAT SDKs.
- Document rules by resource with links to official sources.

### Licence

MIT. See `LICENSE`.
