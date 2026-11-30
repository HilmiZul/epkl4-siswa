<template>
  <div class="card">
    <div class="card-header h4 fw-bold">
      <i class="bi bi-easel"></i> Serahkan Proyek 
      <span class="float-end">
        <nuxt-link to="/proyek" class="btn btn-light btn-sm border border-2 border-dark">Kembali</nuxt-link>
      </span>
    </div>

    <div class="card-body">
      <div class="row">
        <div class="col-md-6 small">
          <form @submit.prevent="createProject">
            <div class="mb-4">
              <label for="judul">Judul <span class="text-danger">*</span></label>
              <input v-model="form.judul" class="form form-control" type="text" placeholder="Tulis proyek..." required />
            </div>
            <div class="mb-4">
              <label for="deskripsi">Deskripsi <span class="text-danger">*</span></label>
              <textarea v-model="form.deskripsi" class="form form-control" name="deskripsi" id="deskripsi" rows="4" placeholder="Deskripsikan proyekmu..." required></textarea>
            </div>
            <div class="mb-4">
              <label for="url">URL <span class="text-danger">*</span> <span class="text-muted">(Web/Github/Drive/Youtube)</span></label>
              <input v-model="form.url" class="form form-control" type="url" placeholder="https://..." required />
            </div>

            <button :disabled="isSending" class="btn btn-dark border border-2 border-dark">
              <span v-if="isSending">Sedang megirim</span>
              <span v-else>Serahkan</span>
            </button>
          </form>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { navigateTo } from 'nuxt/app'
import { useAuthStore } from '~/stores/auth'
import { useProjectStore } from '~/stores/project'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Tambah Proyek — e-PKL / SMKN 4 Tasikmalaya." })

const auth = useAuthStore()
const projectStore = useProjectStore()
const reference = useReferenceStore()
const siswaId = auth.user?.siswa ?? ''
const isSending = ref(false)
const form = ref({
  judul: '',
  deskripsi: '',
  url: '',
  program_keahlian: auth.user?.program_keahlian ?? '',
  siswa: siswaId,
  iduka: '',
  pembimbing: '',
})

// Mengambil data pemetaan dan guru pembimbing lalu menyerahkan proyek baru.
async function createProject() {
  isSending.value = true

  try {
    const [mapping, student] = await Promise.all([
      reference.fetchStudentMapping(siswaId),
      reference.fetchStudent(siswaId),
    ])

    const firstMapping = mapping.items[0]

    await projectStore.createProject({
      judul: form.value.judul ?? '',
      deskripsi: form.value.deskripsi ?? '',
      url: form.value.url ?? '',
      program_keahlian: form.value.program_keahlian ?? '',
      siswa: siswaId,
      iduka: firstMapping?.iduka ?? '',
      pembimbing: student.guru_pembimbing ?? '',
    })

    navigateTo("/proyek")
  } finally {
    isSending.value = false
  }
}

// Mengalihkan ke daftar proyek jika siswa sudah punya proyek.
async function getProject() {
  const project = await projectStore.fetchProject(siswaId)
  if (project) navigateTo('/proyek')
}

// Memeriksa kelengkapan pemetaan sebelum menampilkan form proyek.
async function getPemetaanByPeserta() {
  try {
    const flags = await projectStore.fetchMappingFlags(siswaId)
    if (!flags.hasMappingIduka || !flags.hasMappingTeacher) navigateTo('/proyek')
  } catch (error) {
    navigateTo('/proyek')
  }
}

onMounted(() => {
  getProject()
  getPemetaanByPeserta()
})
</script>
