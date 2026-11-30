<template>
  <div class="">
    <div class="h4 fw-bold text-center text-grey">
      <span v-if="meta_pemetaan">{{ form.nama }}</span>
      <span v-else>IDUKA</span>
    </div>
  </div>
  <div class="card">
    <div class="card-body">
      <loading v-if="isLoading" />
      <div v-else class="row">
        <div v-if="!meta_pemetaan" class="col-md-12">
          <div class="text-center text-muted pb-5">
            <div class="fs-1 pt-5"><i class="bi bi-database"></i></div>
            <span class="fw-bold fs-4">Belum pemetaan tempat</span>
          </div>
        </div>
        <div v-else class="col-md-6">
          <form @submit.prevent="updateIduka">
            <div class="mb-4">
              <label for="pimpinan">Pimpinan <span class="text-danger">*</span></label>
              <input v-model="form.pimpinan" :disabled="isLoading || isSaving" type="text" id="pimpinan"
                class="form form-control" placeholder="nama pimpinan" required>
            </div>
            <div class="mb-4">
              <label for="kontak">Kontak <span class="text-danger">*</span></label>
              <input v-model="form.kontak" :disabled="isLoading || isSaving" type="text" id="kontak"
                class="form form-control" placeholder="nomor telepon/HP kantor" required>
            </div>
            <div class="mb-4">
              <label for="email">Email (opsional)</label>
              <input v-model="form.email" :disabled="isLoading || isSaving" type="email" id="email"
                class="form form-control" placeholder="email kantor kalo ada">
            </div>
            <div class="mb-4">
              <label for="instruktur">Instruktur <span class="text-danger">*</span></label>
              <input v-model="form.pembimbing_iduka" :disabled="isLoading || isSaving" type="text" id="instruktur"
                class="form form-control" placeholder="nama pembimbing di tempat PKL" required>
            </div>
            <button :disabled="isSaving" class="btn btn-dark border border-2 border-dark">
              <span v-if="isSaving">Sedang menyimpan</span>
              <span v-else>Simpan</span>
            </button>
            <span v-if="isSaved" class="ms-2 fst-italic text-muted fw-bold small">Berhasil tersimpan!</span>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Identitas IDUKA — e-PKL / SMKN 4 Tasikmalaya." })

const auth = useAuthStore()
const reference = useReferenceStore()
const pesertaId = auth.user?.siswa ?? ''

const isLoading = ref(true)
const isSaving = ref(false)
const isSaved = ref(false)
const form = ref({
  "pimpinan": "loading",
  "kontak": "loading",
  "email": "loading",
  "pembimbing_iduka": "loading",
})
const meta_pemetaan = ref(null)

// Mengambil data IDUKA siswa dari store referensi.
async function getIdukaByIdPeserta(loading = true) {
  isLoading.value = loading

  try {
    const mapping = await reference.fetchStudentMapping(pesertaId)
    const firstMapping = mapping.items[0]
    const iduka = firstMapping
      ? firstMapping.expand?.iduka ?? await reference.fetchIduka(firstMapping.iduka)
      : null

    if (iduka) {
      form.value = { ...iduka }
      meta_pemetaan.value = iduka
    } else {
      meta_pemetaan.value = null
    }
  } finally {
    isLoading.value = false
  }
}

// Menyimpan perubahan identitas IDUKA melalui store referensi.
async function updateIduka() {
  isSaving.value = true
  isSaved.value = false

  try {
    const response = await reference.updateIduka(form.value.id, {
      "pimpinan": form.value.pimpinan,
      "kontak": form.value.kontak,
      "email": form.value.email,
      "pembimbing_iduka": form.value.pembimbing_iduka,
    })

    form.value = { ...response }
    meta_pemetaan.value = response
    isSaved.value = true
  } finally {
    isSaving.value = false
  }
}

onMounted(() => {
  getIdukaByIdPeserta()
})
</script>
