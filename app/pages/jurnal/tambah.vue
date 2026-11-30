<template>
  <div v-if="isMobile" class="card">
    <div class="card-header">
      <span class="h5 fw-bold">Buat Jurnal</span>
      <NuxtLink to="/jurnal" class="float-end btn btn-light btn-sm border border-2 border-dark">Kembali</NuxtLink>
    </div>
    <div class="card-body">
      <div class="mb-3">
        <label for="foto" class="text-muted label-berkas border-2 p-2"><i class="bi bi-camera-fill"></i> Ambil
          foto kegiatan</label>
        <div v-if="form.foto" class="small fst-italic">Foto: {{ form.foto?.name }}</div>
        <input @change="compressFile"
          class="form-control-file" type="file" id="foto" accept="image/*" capture="user" required />
      </div>
      <div class="mb-4">
        <label for="elemen">Tujuan Pembelajaran</label>
        <select v-model="form.elemen" :disabled="!form.foto" id="elemen" class="form form-control form-select" required>
          <option disabled value="" selected>&#8212; Pilih &#8212;</option>
          <option v-for="elemen in elements" :key="elemen.id" :value="elemen.id">{{ elemen.tujuan }}</option>
        </select>
      </div>
      <div class="mb-4">
        <label for="deskripsi">Ceritakan Kegiatanmu!</label>
        <textarea v-model="form.deskripsi" :disabled="form.foto && form.elemen.length < 1"
          @input="removeSingleSpaceIfEmpty" id="deskripsi" class="form form-control mb-2"
          placeholder="Gunakan bahasa indonesia baik dan benar. Sesuaikan dengan tujuan yang dipilih, boleh ditulis paragraf atau daftar urutan. Asal jangan curhat..."
          rows="5" required></textarea>
        <span class="mb-3 fw-bold small">
          <i v-if="form.deskripsi.length > 124" class="bi bi-check-circle-fill text-success"></i>
          {{ form.deskripsi.length }} <span v-if="form.deskripsi.length < 125" class="text-muted"> (min. 125
            karakter)</span>
        </span>
      </div>
      <div class="mb-4 smallest text-muted">
        Saya setuju dengan <nuxt-link to="/privacy" target="_blank"
          class="link text-muted">kebijakan privasi & syarat penggunaan</nuxt-link>.
      </div>
      <button @click="buatJurnalBaru(false)" :disabled="isPosting || (form.foto && form.deskripsi.length < 125)"
        class="btn btn-dark btn-sm me-2 border border-2 border-dark">
        <span v-if="!isPosting"><i class="bi bi-send"></i> Kirim</span>
        <span v-else>Sedang mengirim</span>
      </button>
      <button @click="buatJurnalBaru(true)" v-if="form.foto && form.elemen" class="btn btn-light btn-sm border border-2 border-dark float-end"><i class="bi bi-save"></i> Simpan draft</button>
    </div>
  </div>
</template>


<script setup vapor>
import { onMounted, ref } from 'vue'
import Compressor from 'compressorjs'
import { navigateTo } from 'nuxt/app'
import { useAuthStore } from '~/stores/auth'
import { useJournalStore } from '~/stores/journal'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Jurnal — e-PKL / SMKN 4 Tasikmalaya." })

const { isMobile } = useDevice()
if (!isMobile) navigateTo('/jurnal')

const auth = useAuthStore()
const journal = useJournalStore()
const reference = useReferenceStore()

const prokel = auth.user?.program_keahlian
const isLoading = ref(true)
const isPosting = ref(false)
const isSaved = ref(false)
const elements = ref([])
const pemetaan = ref([])
const currStudent = ref('')
const currIduka = ref('')

const form = ref({
  "deskripsi": "",
  "elemen": "",
  "siswa": auth.user?.id ?? '',
  "pembimbing": "",
  "iduka": "",
  "program_keahlian": prokel,
  "foto": "",
  "isDraft": false
})

const formEdit = ref({
  "id": "",
  "deskripsi": "",
  "elemen": "",
  "siswa": auth.user?.id ?? '',
  "pembimbing": "",
  "iduka": "",
  "program_keahlian": prokel,
  "foto": "",
})

// Membentuk payload jurnal hanya dari field yang boleh dikirim ke PocketBase.
function buildJournalPayload(source) {
  return {
    deskripsi: source.deskripsi ?? '',
    elemen: source.elemen ?? '',
    siswa: source.siswa ?? '',
    pembimbing: source.pembimbing ?? '',
    iduka: source.iduka ?? '',
    program_keahlian: source.program_keahlian ?? '',
    foto: source.foto ?? '',
    isDraft: Boolean(source.isDraft),
  }
}

// fungsi ini nerima 2 params
// isDraft untuk menyimpan draft dengan type bool
// isUpdate untuk membedakan antara Buat Baru atau Update yang berasal dari Edit Jurnal
// secara default isUpdate bernilai False, ini disesuein sama nama func-nya.
async function buatJurnalBaru(isDraft, isUpdate=false) {
  isPosting.value = true
  isSaved.value = false

  try {
    if (isUpdate) {
      formEdit.value.isDraft = isDraft
      await journal.updateJournal(formEdit.value.id, buildJournalPayload(formEdit.value))
    } else {
      form.value.isDraft = isDraft
      await journal.createJournal(buildJournalPayload(form.value))
    }

    isSaved.value = true
    form.value.elemen = ""
    form.value.deskripsi = ""
    form.value.foto = ""
    navigateTo('/jurnal')
  } finally {
    isPosting.value = false
  }
}

function compressFile(e) {
  // kecilin ukuran file sebelum di unggah!
  // sedikit nguji mental hahaha
  // anw, Xiexie Fengyuan :thumb:
  let file = e.target.files[0]
  if (!file) return;
  let now = new Date()
  let tanggal = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(now)
  new Compressor(file, {
    convertTypes: ['image/webp'],
    mimeType: 'auto',
    quality: 0.4,
    // drew: nempelin watermark ke foto agar tahu sumbernya dan sulit dipalsukan
    drew(context, canvas) {
      context.fillStyle = 'rgba(255, 255, 255, .8',
      context.font = '70px serif',
      context.textAlign = 'center'
      context.fillText('PKL SMKN 4 Tasikmalaya', canvas.width / 2, canvas.height / 2 - 100),
      context.fillText(currIduka.value, canvas.width / 2, canvas.height / 2)
      context.fillText(currStudent.value, canvas.width / 2, canvas.height / 2 + 100)
      context.fillText(tanggal, canvas.width / 2, canvas.height / 2 + 190)
    },
    success(result) {
      form.value.foto = result
      formEdit.value.foto = result
    },
    error(err) {
      console.error(err.message)
    }
  })
}

// Mengambil elemen CP dan konteks pemetaan dari store referensi.
async function getElemenCp() {
  isLoading.value = true

  try {
    const user = auth.hydrate()
    if (!user?.id || !user?.siswa) return

    const [elemenData, studentUser, mapping] = await Promise.all([
      reference.fetchElements(user.program_keahlian),
      reference.fetchStudentUser(user.id),
      reference.fetchStudentMapping(user.siswa),
    ])

    elements.value = elemenData
    pemetaan.value = mapping.items
    currStudent.value = studentUser.expand?.siswa?.nama ?? ''
    currIduka.value = mapping.items[0]?.expand?.iduka?.nama ?? ''

    const firstMapping = mapping.items[0]
    const teacherMapping = await reference.fetchTeacherMapping(
      studentUser.expand?.siswa?.guru_pembimbing,
    )

    // Jurnal hanya bisa dibuat jika pemetaan IDUKA, pembimbing sekolah, dan pemetaan pembimbing sudah lengkap.
    if (firstMapping?.expand?.iduka?.pembimbing_sekolah && teacherMapping) {
      form.value.iduka = firstMapping.iduka ?? ''
      form.value.pembimbing = studentUser.expand?.siswa?.guru_pembimbing ?? ''
    } else {
      navigateTo('/jurnal')
    }
  } finally {
    isLoading.value = false
  }
}

// Mengalihkan ke daftar jurnal jika hari ini sudah membuat jurnal.
async function isTodayPostJournal() {
  const posted = await journal.fetchTodayStatus()
  if (posted) navigateTo('/jurnal')
}

onMounted(() => {
  getElemenCp()
  isTodayPostJournal()
})
</script>


<style scoped>
.form-control-file {
  display: none;
}

.foto-container {
  width: 100%;
  height: 200px;
}

.foto {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

</style>
