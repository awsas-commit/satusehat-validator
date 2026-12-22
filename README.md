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
node ./bin/cli.js examples/
node ./bin/cli.js --json examples/
```

Untuk folder, CLI memeriksa file `.json` langsung di dalamnya, tanpa masuk ke subfolder. Output teks berisi ringkasan per file dan hasil gabungan. Gunakan `--json` untuk laporan lengkap. Folder tanpa file `.json` dianggap error.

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
- Contoh integrasi dengan SDK SATUSEHAT yang sudah ada, tanpa menggantikan SDK tersebut.
- Dokumentasi aturan per resource dengan tautan sumber resmi.

## English summary

Offline pre-flight checker for SATUSEHAT (Indonesia national health platform) FHIR R4 payloads. It catches missing required elements, invalid enum values, malformed references, unresolved Bundle references, NIK identifier mistakes, and timezone problems before you POST, and explains SATUSEHAT `OperationOutcome` rejections in plain Indonesian. It is not an official Kemenkes tool and not a full ID Core profile validator.

Run `node ./bin/cli.js examples/` to check the folder's `.json` files in name order, without visiting subfolders. The CLI prints a summary per file and a combined result. Use `node ./bin/cli.js --json examples/` for the full array of reports. Errors or a folder with no JSON files return exit code 1; clean or warning-only results return 0.

## Lisensi

MIT. Lihat `LICENSE`.
