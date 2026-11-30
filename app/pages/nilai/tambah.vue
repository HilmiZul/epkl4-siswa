<template>
  <div class="card">
    <div class="card-header">
      <span class="h4 fw-bold">Serahkan Nilai</span>
      <span class="float-end">
        <nuxt-link to="/nilai" class="btn btn-light btn-sm border border-2 border-dark">Kembali</nuxt-link>
      </span>
    </div>
    <div class="card-body">
      <Loading v-if="isLoadingMetaPemetaan" />
      <div v-else class="row">
        <div v-if="$device.isMobile" class="col-lg-6">
          <form @submit.prevent="buatBaru">
            <div class="mb-4">
              <label for="fotonilai">Foto Halaman Nilai <span class="text-danger">*</span></label>
              <input @change="compressFile" class="form form-control" type="file" id="fotonilai" accept="image/*" capture="environment" required />
            </div>
            <div class="mb-4">
              <label for="el_softskill">Nilai Elemen 1 <span class="text-danger">*</span></label>
              <input v-model="form.nilai_elemen1" type="number" min="0" max="100" id="el_softskill" class="form form-control" required>
            </div>
            <div class="mb-4">
              <label for="el_hardskill">Nilai Elemen 2 <span class="text-danger">*</span></label>
              <input :disabled="form.nilai_elemen1 < 1" v-model="form.nilai_elemen2" type="number" min="0" max="100" id="el_hardskill" class="form form-control" required>
            </div>
            <div class="mb-4">
              <label for="el_pengembangan_hardskill">Nilai Elemen 3 <span class="text-danger">*</span></label>
              <input :disabled="form.nilai_elemen2 < 1" v-model="form.nilai_elemen3" type="number" min="0" max="100" id="el_pengembangan_hardskill" class="form form-control" required>
            </div>
            <div class="mb-4">
              <label for="el_wirausaha">Nilai Elemen 4 <span class="text-danger">*</span></label>
              <input :disabled="form.nilai_elemen2 < 1" v-model="form.nilai_elemen4" type="number" min="0" max="100" id="el_wirausaha" class="form form-control" required>
            </div>

            <hr>

            <div class="mb-4 form-check form-switch">
              <input v-model="form.isEntrust" class="form-check-input" type="checkbox" id="entrust" switch>
              <label for="entrust">Sertifikat (opsional)</label>
            </div>
            <div v-if="form.isEntrust">
              <div class="mb-4">
                <label for="pj_penandatangan">Jabatan Penandatangan <span class="text-danger">*</span></label>
                <input :disabled="form.nilai_elemen4 < 1" v-model="form.pj_penandatangan" type="text" id="pj_penandatangan" class="form form-control" placeholder="CEO/Direktur/Kepala Bengkel..." required>
              </div>
              <div class="mb-4">
                <label for="nama_pj_penandatangan">Nama Lengkap Pejabat Penandatangan <span class="text-danger">*</span></label>
                <input :disabled="form.pj_penandatangan < 1" v-model="form.nama_pj_penandatangan" type="text" id="nama_pj_penandatangan" class="form form-control" placeholder="Tulis nama lengkap pejabat..." required>
              </div>
              <div class="mb-4">
                <label for="nomor_pegawai">NIP <span class="text-muted">(opsional)</span></label>
                <input v-model="form.nomor_pegawai" type="text" id="nomor_pegawai" class="form form-control" placeholder="Kosongkan jika tidak ada">
              </div>
              <div class="mb-4">
                <label for="nomor_sertifikat">Nomor Sertifikat <span class="text-muted">(opsional)</span></label>
                <input v-model="form.nomor_sertifikat" type="text" id="nomor_sertifikat" class="form form-control" placeholder="Kosongkan jika tidak ada">
              </div>
              <div class="mb-4">
                <label for="logo_iduka">Logo IDUKA <span class="text-muted">(apabila punya)</span></label>
                <input @change="compressFileLogo" class="form form-control" type="file" id="logo_iduka" accept="image/*" />
              </div>
            </div>
            <button :disabled="isSending || form.nilai_elemen1 < 1 || form.nilai_elemen2 < 1 || form.nilai_elemen3 < 1 || form.nilai_elemen4 < 1" class="btn btn-dark me-2 border border-2 border-dark">
              <span v-if="isSending">Sedang mengirim</span>
              <span v-else>Serahkan</span>
            </button>
            <nuxt-link to="/nilai" class="btn btn-light border border-2 border-dark">Kembali</nuxt-link>
            <span v-if="isSaved" class="ms-3 small fst-italic text-muted">Nilai berhasil diserahkan!</span>
          </form>
        </div>
        <div v-else class="col-lg-12">
          <div class="alert alert-warning border border-2 border-dark">
            Silahkan gunakan <em>Smartphone</em>!
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import Compressor from 'compressorjs'
import { useAuthStore } from '~/stores/auth'
import { useGradeStore } from '~/stores/grade'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Buat Nilai — e-PKL / SMKN 4 Tasikmalaya." })

const auth = useAuthStore()
const grade = useGradeStore()
const reference = useReferenceStore()

const isSending = ref(false)
const isSaved = ref(false)
const isLoadingMetaPemetaan = ref(true)
const prokel = auth.user?.program_keahlian
const siswaId = auth.user?.siswa ?? ''
const metaPemetaan = ref(null)
const pembimbingId = ref('')

const form = ref({
  "nilai_elemen1": 0,
  "nilai_elemen2": 0,
  "nilai_elemen3": 0,
  "nilai_elemen4": 0,
  "foto_jurnal_nilai": "",
  "iduka": "",
  "siswa": "",
  "program_keahlian": prokel,
  "pj_penandatangan": "",
  "logo": "",
  "isEntrust": false,
  "isValid": false,
  "nama_pj_penandatangan": "",
  "nomor_sertifikat": "",
  "nomor_pegawai": "",
  "pembimbing": ""
})

// Membentuk payload nilai hanya dari field yang boleh dikirim ke PocketBase.
function buildGradePayload() {
  return {
    nilai_elemen1: Number(form.value.nilai_elemen1) || 0,
    nilai_elemen2: Number(form.value.nilai_elemen2) || 0,
    nilai_elemen3: Number(form.value.nilai_elemen3) || 0,
    nilai_elemen4: Number(form.value.nilai_elemen4) || 0,
    foto_jurnal_nilai: form.value.foto_jurnal_nilai ?? '',
    iduka: metaPemetaan.value?.iduka ?? '',
    siswa: siswaId,
    program_keahlian: form.value.program_keahlian ?? '',
    pj_penandatangan: form.value.pj_penandatangan ?? '',
    logo: form.value.logo ?? '',
    isEntrust: Boolean(form.value.isEntrust),
    isValid: false,
    nama_pj_penandatangan: form.value.nama_pj_penandatangan ?? '',
    nomor_sertifikat: form.value.nomor_sertifikat ?? '',
    nomor_pegawai: form.value.nomor_pegawai ?? '',
    pembimbing: pembimbingId.value || form.value.pembimbing || '',
  }
}

// Menyerahkan nilai baru melalui store lalu kembali ke daftar nilai.
async function buatBaru() {
  isSending.value = true
  isSaved.value = false

  try {
    await grade.createGrade(buildGradePayload())
    isSaved.value = true
    navigateTo('/nilai')
  } finally {
    isSending.value = false
  }
}

function compressFile(e) {
  const file = e.target.files[0]
  if (!file) return
  new Compressor(file, {
    quality: 0.6,
    success(result) {
      form.value.foto_jurnal_nilai = result
    },
    error(err) {
      console.error(err.message)
    }
  })
}

function compressFileLogo(e) {
  const file = e.target.files[0]
  if (!file) return
  new Compressor(file, {
    quality: 0.6,
    success(result) {
      form.value.logo = result
    },
    error(err) {
      console.log(err.message)
    }
  })
}

// Mengambil status pemetaan IDUKA dan guru pembimbing dari store.
async function getIdukaByPeserta() {
  isLoadingMetaPemetaan.value = true

  try {
    const [flags, mapping] = await Promise.all([
      grade.fetchMappingFlags(siswaId),
      reference.fetchStudentMapping(siswaId),
    ])

    if (!flags.hasMappingIduka || !flags.hasMappingTeacher) {
      navigateTo('/nilai')
      return
    }

    metaPemetaan.value = mapping.items[0] ?? null
  } catch (error) {
    navigateTo('/nilai')
  } finally {
    isLoadingMetaPemetaan.value = false
  }
}

// Mengalihkan ke daftar nilai jika siswa sudah pernah menyerahkan nilai.
async function getNilai() {
  const certificate = await grade.fetchCertificate(siswaId)
  if (certificate) navigateTo('/nilai')
}

// Mengambil guru pembimbing siswa dari store referensi.
async function getSiswa() {
  const student = await reference.fetchStudent(siswaId)
  pembimbingId.value = student.guru_pembimbing ?? ''
}

onMounted(() => {
  getSiswa()
  getNilai()
  getIdukaByPeserta()
})
</script>
