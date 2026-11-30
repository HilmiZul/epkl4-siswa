<template>
  <div class="card">
    <div class="card-header">
      <span class="h4 fw-bold"><i class="bi bi-journal-bookmark-fill"></i> Elemen</span>
    </div>
    <div class="card-body">
      <div class="alert alert-secondary small">
        Berikut elemen mapel PKL yang digunakan untuk Jurnal harian.
      </div>

      <loading v-if="isLoading" />

      <div v-if="elements" class="accordion accordion-flush" id="accordion-parent">
        <div v-for="(elemen,i) in elements" :key="elemen.id" class="accordion-item border-bottom border-1 border-grey">
          <div class="accordion-header">
            <button class="accordion-button collapsed fw-bold" type="button" data-bs-toggle="collapse" :data-bs-target="`#flush-${elemen.id}`" aria-expanded="false" :aria-controls="`flush-${elemen.id}`">
              <span class="badge text-muted border border-2 border-grey me-2">{{ i+1 }}</span> {{ elemen.elemen }}
            </button>
          </div>
          <div :id="`flush-${elemen.id}`" class="accordion-collapse collapse" data-bs-parent="#accordion-parent">
            <div class="accordion-body">
              <strong>CP</strong>
              <p>{{ elemen.cp }}</p>
              <strong>Tujuan</strong>
              <p class="pre-text">{{ elemen.tujuan }}</p>
            </div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { usePocketBaseUser } from '~/composables/pocketBaseUser'
import { useReferenceStore } from '~/stores/reference'

definePageMeta({ middleware: 'auth' })
useHead({ title: "Elemen — e-PKL / SMKN 4 Tasikmalaya." })

const user = usePocketBaseUser()
const reference = useReferenceStore()
const prokel = user.user.value.program_keahlian
const isLoading = ref(true)
const elements = ref([])

// Mengambil elemen CP dari cache store referensi.
async function getElemenCp() {
  isLoading.value = true

  try {
    elements.value = await reference.fetchElements(prokel)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => getElemenCp())
</script>

<style scoped>
.list-group .list-group-item a:hover {
  color: #b5d2ad;
}
.pre-text {
  white-space: pre-wrap;
}
button:focus {
  box-shadow: none !important;
}
</style>
