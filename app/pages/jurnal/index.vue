<template>
  <div class="card">
    <div class="card-header">
      <span class="h5 fw-bold"><i class="bi bi-journals"></i> Jurnal</span>
      <span v-if="$device.isMobile">
        <span v-if="pemetaan.length > 0 && !havePostJournalToday && pemetaan[0]?.expand?.iduka?.pembimbing_sekolah && siswa?.expand?.siswa?.guru_pembimbing" class="float-end journal-button">
          <NuxtLink to="/jurnal/tambah" class="btn btn-dark btn-sm border border-2 border-dark"><i class="bi bi-pencil-square"></i> Buat</NuxtLink>
        </span>
      </span>
    </div>
    <!-- ./card-heder -->

    <!-- TODO: create single modal Edit Jurnal save draft and kirim button call diff function and querying must be UPDATE not CREATE -->
      <div v-if="$device.isMobile" class="modal" id="edit-jurnal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content rounded-0 border border-2 border-dark shadow-lg">
            <div class="modal-header fw-bold rounded-0 border-bottom border-bottom-0">
              <i class="bi bi-pencil-square me-2"></i> Edit Jurnal
              <button class="btn-close" type="button" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <div class="mb-3">
                  <label for="foto" class="text-muted label-berkas border-2 p-2"><i class="bi bi-camera-fill"></i> Ganti 
                    foto kegiatan?</label>
                  <div v-if="formEdit.foto" class="small fst-italic">
                    <span v-if="formEdit.foto?.name">Foto baru: {{ formEdit.foto?.name }}</span>
                    <img v-else :src="`${host}/api/files/${formEdit.collectionId}/${formEdit.id}/${formEdit.foto}`" :alt="formEdit.id" width="65px" />
                  </div>
                  <input @change="compressFile"
                    class="form-control-file" type="file" id="foto" accept="image/*" capture="user" required />
                </div>
                <div class="mb-4">
                  <label for="elemen">Tujuan Pembelajaran</label>
                  <select v-model="formEdit.elemen" :disabled="!formEdit.foto" id="elemen" class="form form-control form-select" required>
                    <option disabled value="" selected>&#8212; Pilih &#8212;</option>
                    <option v-for="elemen in elements" :key="elemen.id" :value="elemen.id">{{ elemen.tujuan }}</option>
                  </select>
                </div>
                <div class="mb-4">
                  <label for="deskripsi">Ceritakan Kegiatanmu!</label>
                  <textarea v-model="formEdit.deskripsi" :disabled="formEdit.foto && formEdit.elemen.length < 1"
                    @input="removeSingleSpaceIfEmpty" id="deskripsi" class="form form-control mb-2"
                    placeholder="Gunakan bahasa indonesia baik dan benar. Sesuaikan dengan tujuan yang dipilih, boleh ditulis paragraf atau daftar urutan. Asal jangan curhat..."
                    rows="5" required></textarea>
                  <span class="mb-3 fw-bold small">
                    <i v-if="formEdit.deskripsi.length > 124" class="bi bi-check-circle-fill text-success"></i>
                    {{ formEdit.deskripsi.length }} <span v-if="formEdit.deskripsi.length < 125" class="text-muted"> (min. 125
                      karakter)</span>
                  </span>
                </div>
                <div class="mb-4 smallest text-muted">
                  Saya setuju dengan <nuxt-link to="/privacy" target="_blank"
                    class="link text-muted">kebijakan privasi & syarat penggunaan</nuxt-link>.
                </div>
                <button @click="buatJurnalBaru(false, true)" :disabled="isPosting || (formEdit.foto && formEdit.deskripsi.length < 125)"
                  class="btn btn-dark me-2 border border-2 border-dark" data-bs-dismiss="modal">
                  <span v-if="!isPosting"><i class="bi bi-send"></i> Kirim</span>
                  <span v-else>Sedang mengirim</span>
                </button>
                <span class="link small fw-bold text-muted hand-cursor" data-bs-dismiss="modal">Tutup</span>
                <div @click="buatJurnalBaru(true, true)" v-if="formEdit.foto && formEdit.elemen" data-bs-dismiss="modal" class="float-end pt-2 smallest fw-bold hand-cursor"><i class="bi bi-save"></i> Simpan draft</div>
            </div>
          </div>
        </div>
      </div>

    <!-- card-body -->
    <div class="card-body">
      <div class="row">
        <div class="col-md-12">
          <div v-if="countDraftJournal > 0 || notValidCount > 0" class="alert alert-warning small">
            <div v-if="countDraftJournal > 0">
              <span class="fw-bold">{{ countDraftJournal }}</span> Draft
            </div>
            <div v-if="notValidCount > 0">
              <span class="fw-bold">{{ notValidCount }}</span> Jurnal belum divalidasi 
            </div>
          </div>
          <div class="row">
            <div class="col-md-12 p-0">

              <!-- Filter by elemen / tujuan pembelajaran -->
              <!-- <div class="mx-3 mt-2 sticky"> -->
              <!--   <select @change="getJournals" v-model="opsiFilterElemen" name="elemen" class="form form-select form-sm"> -->
              <!--     <option value="" disabled>Filter Jurnal</option> -->
              <!--     <option value="Semua">Semua</option> -->
              <!--     <option value="sesuai">Sesuai Elemen</option> -->
              <!--     <option value="Lain-lain">Tidak Sesuai Elemen</option> -->
              <!--   </select>  -->
              <!-- </div> -->

              <div v-if="!isLoadingJournals" class="text-center text-muted fw-bold fs-4">
                <span v-if="journals.totalItems == 0">
                  <div class="fs-1 pt-5"><i class="bi bi-database"></i></div>
                  Belum ada jurnal
                </span>
              </div>

              <Loading class="py-3" v-if="isLoadingJournals" />
              <div v-else v-for="journal in journals.items" :key="journal.id"
                class="card jurnal-hover jurnal-item no-shadow">
                <div class="card-body">
                  <!-- <div class="bookmark fs-2">
                    <div v-if="journal.expand.elemen.elemen == 'Lain-lain'" class="bookmark-icon text-danger"><i class="bi bi-bookmark-fill"></i></div>
                    <div v-else class="bookmark-icon text-info"><i class="bi bi-bookmark-fill"></i></div>
                  </div> -->
                  <div class="mb-1 smallest fw-bold text-muted">
                    <span v-if="journal.expand.elemen.elemen == 'Lain-lain'"><i
                        class="bi bi-bookmark-fill text-dark"></i> {{ journal.expand.elemen.elemen }}</span>
                    <span v-else><i class="bi bi-bookmark"></i> {{ journal.expand.elemen.elemen }}</span>
                  </div>
                  <span class="text-muted smallest"><i class="bi bi-calendar2-date"></i> {{ journal.created }}</span>
                  <article class="my-3 pre-text">
                    {{ journal.deskripsi }}
                  </article>

                  <div v-if="journal.foto" class="my-3 foto-container hand-cursor" data-bs-toggle="modal"
                    :data-bs-target="`#foto-${journal.id}`">
                    <img :src="`${host}/api/files/${journal.collectionId}/${journal.id}/${journal.foto}`"
                      :alt="journal.deskripsi" class="foto" />
                  </div>
                  <div v-if="journal.isValid" class="text-muted small float-start">
                    <span class="text-danger"><i class="bi bi-heart-fill"></i></span>
                  </div>
                  <div v-else class="text-muted small float-start">
                    <span class="text-danger me-2"><i class="bi bi-heart"></i></span>
                    <span v-if="$device.isMobile && journal.isDraft" data-bs-toggle="modal" data-bs-target="#edit-jurnal" @click="setModalEditJurnal(journal)" class="badge border border-1 border-danger text-danger smallest hand-cursor">
                      <i class="bi bi-pencil-square"></i> Edit Draft
                    </span>
                  </div>

                  <div v-if="journal.isComment" @click="getKomentarByIdJurnal(journal)" class="float-end text-muted small hand-cursor" data-bs-toggle="modal" data-bs-target="#modal-lihat-komentar">
                    <i class="bi bi-chat-left-fill"></i> Lihat komentar
                  </div>

                </div>

                <!-- MODAL FOTO PREVIEW -->
                <div v-if="journal.foto" class="modal" :id="`foto-${journal.id}`" aria-hidden="true" tabindex="-1">
                  <div class="modal-dialog modal-dialog-centered modal-xl">
                    <div class="modal-content rounded-0 border border-3 border-dark shadow-lg">
                      <div class="modal-header rounded-0 border-0 border-bottom border-3 border-dark fw-bold">
                        Preview
                        <button class="btn-close" data-bs-dismiss="modal" label="Close"></button>
                      </div>
                      <div class="modal-body p-0">
                        <img :src="`${host}/api/files/${journal.collectionId}/${journal.id}/${journal.foto}`"
                          :alt="journal.deskripsi" class="foto-preview" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- single modal: lihat komentar -->
              <div class="modal" id="modal-lihat-komentar">
                <div class="modal-dialog modal-dialog-centered">
                  <div class="modal-content rounded-0 border border-3 border-dark shadow-lg">
                    <div class="modal-body">
                      <loading-placeholder v-if="isLoadingKomentar" row="1" col="12" /> 
                      <div v-else>
                        <div v-if="pratinjauKomentar" class="text-muted small">{{ pratinjauKomentar.created }}</div>
                        <div v-if="pratinjauKomentar" class="pre-text small my-2">
                          {{ pratinjauKomentar.komentar }}
                        </div>
                      </div>
                      <div class="text-end text-muted fw-bold mt-3 hand-cursor" data-bs-dismiss="modal">Tutup</div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>

          <div class="row my-3 mb-2">
            <div v-if="!isLoadingJournals" class="col-md-12">
              <loading v-if="isMovingPage" /> 
              <!--<div v-else>
                <div v-if="journals || isMovingPage" class="text-muted smallest mb-2">
                  <span v-if="journals.totalItems">Halaman {{ journals.page }} dari {{ journals.totalPages }}</span>
                </div>
              </div>
              <button v-if="journals.totalItems" :disabled="isMovingPage || journals.page < 2"
                @click="pagination(journals.page - 1, false)" class="btn btn-info me-2 border border-2 border-dark">
                sebelumnya
              </button>-->
              <div class="text-center">
                <button v-if="journals.totalItems" :disabled="isMovingPage || journals.page >= journals.totalPages" @click="pagination(journals.page + 1, false)" class="btn btn-dark border border-2 border-dark">
                  muat lagi <i class="bi bi-arrow-down"></i>
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import Compressor from 'compressorjs'
import { useAuthStore } from '~/stores/auth'
import { useJournalStore } from '~/stores/journal'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Jurnal — e-PKL / SMKN 4 Tasikmalaya." })

const config = useRuntimeConfig()
const host = config.public.apiBaseUrl + ":" + config.public.apiPort
const auth = useAuthStore()
const journal = useJournalStore()
const reference = useReferenceStore()

const { journals, draftCount, notValidCount, hasPostedToday, commentPreview } = storeToRefs(journal)

const prokel = auth.user?.program_keahlian
const isLoading = ref(true)
const isLoadingJournals = ref(true)
const isPosting = ref(false)
const isSaved = ref(false)
const elements = ref([])
const pemetaan = ref([])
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
const isMovingPage = ref(false)
const currStudent = ref('')
const currIduka = ref('')
const isLoadingKomentar = ref(true)
const opsiFilterElemen = ref('')
const siswa = ref()

const countDraftJournal = draftCount
const havePostJournalToday = hasPostedToday
const pratinjauKomentar = commentPreview

// Mengambil elemen CP dan konteks pemetaan siswa dari store referensi.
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
    siswa.value = studentUser
    pemetaan.value = mapping.items
    currStudent.value = studentUser.expand?.siswa?.nama ?? ''
    currIduka.value = mapping.items[0]?.expand?.iduka?.nama ?? ''

    if (mapping.items.length > 0) {
      form.value.iduka = mapping.items[0].iduka ?? ''
      form.value.pembimbing = mapping.items[0].expand?.iduka?.pembimbing_sekolah ?? ''
    }
  } finally {
    isLoading.value = false
  }
}

// Menyimpan tanggal jurnal terakhir untuk tombol buat jurnal.
async function isTodayPostJournal() {
  await journal.fetchTodayStatus()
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
  } finally {
    isPosting.value = false
  }
}

// Mengambil daftar jurnal halaman pertama melalui store.
async function getJournals(loading = true) {
  isLoadingJournals.value = loading

  const userId = auth.user?.id ?? ''
  let filter = `siswa="${userId}"`

  if (opsiFilterElemen.value == 'Lain-lain') {
    filter = `siswa="${userId}" && elemen.elemen="Lain-lain"`
  } else if (opsiFilterElemen.value == 'sesuai') {
    filter = `siswa="${userId}" && elemen.elemen!="Lain-lain"`
  }

  try {
    await journal.fetchJournals({ filter })
  } finally {
    isLoadingJournals.value = false
  }
}

// Memuat halaman jurnal berikutnya melalui store.
async function pagination(_page, loading = true) {
  isLoadingJournals.value = loading
  isMovingPage.value = true

  try {
    await journal.loadMore()
  } finally {
    isLoadingJournals.value = false
    isMovingPage.value = false
  }
}

// Mengambil jumlah draft jurnal melalui store.
async function getCountDraftJournal() {
  await journal.fetchDraftCount()
}

// Menampilkan pratinjau komentar dan menandainya sudah dibuka.
async function getKomentarByIdJurnal(item) {
  isLoadingKomentar.value = true

  try {
    await journal.fetchCommentPreview(item)
  } finally {
    isLoadingKomentar.value = false
  }
}

// Menghapus spasi awal yang tidak sengaja diketik pada deskripsi.
function removeSingleSpaceIfEmpty() {
  if (form.value.deskripsi.length < 1 || form.value.deskripsi[0] == ' ') form.value.deskripsi = ''
  if (formEdit.value.deskripsi.length < 1 || formEdit.value.deskripsi[0] == ' ') formEdit.value.deskripsi = ''
}

// Menyalin data jurnal ke form edit agar data pada daftar tidak ikut berubah.
function setModalEditJurnal(jurnal) {
  formEdit.value = { ...jurnal }
}

onMounted(() => {
  getElemenCp()
  getJournals()
  isTodayPostJournal()
  getCountDraftJournal()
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

.foto-preview {
  width: 100%;
  height: 100%;
}

.jurnal-hover:hover {
  background-color: #f9f9f9;
}

.bg-danger {
  background-color: rgb(255, 99, 132) !important;
}

@media screen and (max-width: 992px) {
  .journal-form {
    display: none;
  }
}

/*@media screen and (min-width: 992px) {
  .journal-button {
    display: none;
  }
}*/
.pre-text {
  white-space: pre-wrap;
}

.bookmark {
  position: relative;
}

.bookmark .bookmark-icon {
  position: absolute;
  top: -20px;
  right: -5px;
}

.jurnal-item {
  border: none !important;
  border-bottom: 1px solid #bababa !important;
  border-radius: 0 !important;
}

.no-shadow {
  box-shadow: none !important;
}

.sticky {
  position: sticky !important;
  top: 1rem;
  left: 0;
  z-index: 1;
}
</style>
