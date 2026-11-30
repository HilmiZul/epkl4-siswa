<template>
  <div class="fw-bold text-grey text-center mb-3">Mood Orang Lain</div>
  <div class="card">
    <div class="card-body pt-0 pb-3 ps-2 pe-2">
      <div class="list-group list-group-flush">
        <Loading v-if="isLoading" />
        <div v-else-if="!isLoading && moods.totalItems < 1" class="text-center text-muted pt-3">
          <h1><i class="bi bi-eyeglasses"></i></h1>
          Belum ada <em>update</em>
          <div class="mt-3">
            <NuxtLink to="/" class="btn btn-dark"><i class="bi bi-arrow-left"></i> kembali</NuxtLink>
          </div>
        </div>

        <div v-else v-for="m in moods.items" :key="m.id" class="list-group-item ps-0 pe-0 mt-2">
          <div class="smallest text-muted">{{ m.updated }}</div>
          <div class="small text-muted fw-bold">
            {{ m.nama.charAt(0).toUpperCase() + m.nama.slice(1).toLowerCase() }} 
            <span class="fw-normal">feels {{ m.currentMood?.name }} &#8212;</span> {{ m.currentMood?.emoji }}
          </div>
          <!-- <div data-bs-toggle="modal" data-bs-target="#openModalEmoji" @click="setModalEmoji(m)" class="hand-cursor smallest text-muted mt-2"> -->
          <!--   <i class="bi bi-emoji-smile"></i><sup><i class="bi bi-plus"></i></sup> -->
          <!-- </div> -->
        </div>
      </div>

      <loading v-if="isMovingPage" /> 
      <div class="text-center mt-3">
        <button v-if="moods.totalItems" :disabled="isMovingPage || moods.page >= moods.totalPages" @click="loadMore(moods.page + 1, false)" class="btn btn-dark border border-2 border-dark">
          muat lagi <i class="bi bi-arrow-down"></i>
        </button>
      </div>

      <!-- single modal: emoji reactions -->
      <!-- <div class="modal" id="openModalEmoji" tabindex="-1"> -->
      <!--   <div class="modal-dialog modal-dialog-centered"> -->
      <!--     <div class="modal-content rounded-0 border border-2 border-dark shadow-lg"> -->
      <!--       <div class="modal-header border-bottom border-bottom-0"> -->
      <!--         Reaction -->
      <!--         <button class="btn-close smallest" label="Close" data-bs-dismiss="modal"></button> -->
      <!--       </div> -->
      <!---->
      <!--       <div class="modal-body text-center"> -->
      <!---->
      <!--         <div v-if="isOpenEmojis" class="mood-item"> -->
      <!--           <ul v-for="(emoji, i) in reactions" :key="i"> -->
      <!--             <li @click="handleMood(emoji)" class="hand-cursor" data-bs-dismiss="modal">{{ emoji.emoji }}</li> -->
      <!--           </ul> -->
      <!--         </div> -->
 
              <!-- <h1>👀</h1> -->
              <!-- Nothing to see here &#8212; yet. -->
      <!--       </div> -->
      <!--     </div> -->
      <!--   </div> -->
      <!-- </div> -->

    </div>
  </div>
</template>

<script setup vapor>
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useMoodStore } from '~/stores/mood'

useHead({ title: "Mood — e-PKL / SMKN 4 Tasikmalaya." })
definePageMeta({ middleware: 'auth' })

const moodStore = useMoodStore()
const { moods } = storeToRefs(moodStore)
const isLoading = ref(true)
const isMovingPage = ref(false)

// Mengambil daftar mood halaman pertama melalui store.
async function getAllMood(loading = true) {
  isLoading.value = loading

  try {
    await moodStore.fetchMoods()
  } finally {
    isLoading.value = false
  }
}

// Memuat halaman mood berikutnya melalui store.
async function loadMore(_page, loading = true) {
  isLoading.value = loading
  isMovingPage.value = true

  try {
    await moodStore.loadMore()
  } finally {
    isLoading.value = false
    isMovingPage.value = false
  }
}

onMounted(() => {
  getAllMood()
})
</script>

<style scoped>
.smallest {
  font-size: 11px;
}
ul {
  padding: 0 9px 0 9px;
  list-style-type: none;
  display: inline-block !important;
}
ul li {
  font-size: 1.5rem;
}
</style>
