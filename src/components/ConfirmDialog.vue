<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { X } from '@lucide/vue'
const props = defineProps<{ id: number; title: string; message: string; confirmLabel: string }>()
const emit = defineEmits<{ confirm: [id: number]; cancel: [id: number] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>
<template>
  <dialog
    ref="dialog"
    class="confirm-dialog"
    aria-labelledby="dialog-title"
    aria-describedby="dialog-description"
    @cancel.prevent="emit('cancel', props.id)"
  >
    <div class="dialog-header">
      <h2 id="dialog-title">{{ title }}</h2>
      <button class="icon-button" aria-label="Close dialog" @click="emit('cancel', props.id)">
        <X :size="19" />
      </button>
    </div>
    <p id="dialog-description">{{ message }}</p>
    <div class="dialog-actions">
      <button class="secondary-button" autofocus @click="emit('cancel', props.id)">Cancel</button
      ><button class="primary-button" @click="emit('confirm', props.id)">{{ confirmLabel }}</button>
    </div>
  </dialog>
</template>
