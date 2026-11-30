<template>
  <div class="card">
    <div class="card-header h4 fw-bold">
      <i class="bi bi-easel"></i> Proyek
    </div>


    <div v-if="isLoading" class="card-body py-3">
      <loading />
    </div>

    <div v-else>
      <div v-if="isProjectCreated" class="card-body">
        <div class="alert alert-secondary">
          <div class="fw-bold">Catatan Guru:</div>
          <div v-if="catatanGuru" class="pre-text">{{ catatanGuru }}</div>
          <div v-else class="text-muted fst-italic">(belum ada)</div>
        </div>

        <div class="row">
          <div class="col-md-6 small">

            <div v-if="isSaved" class="alert alert-success">
              Proyek berhasil diperbaharui
            </div>

            <form @submit.prevent="updateProject">
              <div class="mb-4">
                <label for="judul">Judul Proyek <span class="text-danger">*</span></label>
                <input :disabled="isSending" v-model="form.judul" class="form form-control" type="text" placeholder="Tulis judulnya..." required />
              </div>
              <div class="mb-4">
                <label for="deskripsi">Deskripsi <span class="text-muted">(opsional)</span></label>
                <textarea :disabled="isSending" v-model="form.deskripsi" class="form form-control" name="deskripsi" id="deskripsi" rows="4" placeholder="Deskripsikan proyeknya..." required></textarea>
              </div>
              <div class="mb-4">
                <label for="url">URL <span class="text-danger">*</span> <span class="text-muted">(Web/Github/Drive/Youtube)</span></label>
                <input v-model="form.url" class="form form-control" type="url" placeholder="https://..." required />
              </div>

              <button :disabled="isLoading && isSending" class="btn btn-dark border border-2 border-dark">
                <span v-if="isSending">Sedang menyimpan</span>
                <span v-else>Update</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      <div v-else class="card-body">
        <div class="text-center fs-4 fw-bold text-muted py-5">
          <i class="bi bi-database fs-1"></i> <br>
          Belum ada proyek
          <div v-if="hasMappingIduka && hasMappingTeacher" class="mt-3">
            <nuxt-link to="/proyek/tambah" class="btn btn-dark border border-2 border-dark"><i class="bi bi-send"></i> Serahkan proyek</nuxt-link>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useProjectStore } from '~/stores/project'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Proyek — e-PKL / SMKN 4 Tasikmalaya." })

const auth = useAuthStore()
const projectStore = useProjectStore()
const siswaId = auth.user?.siswa ?? ''

const isLoading = ref(true)
const isSending = ref(false)
const isSaved = ref(false)
const form = ref({
  judul: '',
  deskripsi: '',
  url: '',
})
const isProjectCreated = ref(false)
const idProject = ref('')
const catatanGuru = ref('')
const hasMappingIduka = ref(false)
const hasMappingTeacher = ref(false)

// Mengambil data proyek siswa dari store.
async function getProject() {
  isLoading.value = true
  isProjectCreated.value = false

  try {
    const project = await projectStore.fetchProject(siswaId)

    if (project) {
      isProjectCreated.value = true
      form.value = { ...project }
      idProject.value = project.id
      catatanGuru.value = project.catatan_guru ?? ''
    }
  } finally {
    isLoading.value = false
  }
}

// Mengambil status pemetaan IDUKA dan guru pembimbing dari store.
async function getPemetaanByPeserta() {
  try {
    const flags = await projectStore.fetchMappingFlags(siswaId)
    hasMappingIduka.value = flags.hasMappingIduka
    hasMappingTeacher.value = flags.hasMappingTeacher
  } catch (error) {
    hasMappingIduka.value = false
    hasMappingTeacher.value = false
  }
}

// Menyimpan perubahan proyek melalui store.
async function updateProject() {
  isSending.value = true
  isSaved.value = false

  try {
    const response = await projectStore.updateProject(idProject.value, {
      judul: form.value.judul ?? '',
      deskripsi: form.value.deskripsi ?? '',
      url: form.value.url ?? '',
    })

    form.value = { ...response }
    isSaved.value = true
  } finally {
    isSending.value = false
  }
}

onMounted(() => {
  getProject()
  getPemetaanByPeserta()
})
</script>
