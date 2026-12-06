<template>
  <ion-list-header class="find-results-header">
    <ion-checkbox
      v-if="selectable && selectMode"
      :checked="allSelected"
      :indeterminate="someSelected && !allSelected"
      :aria-label="selectAllLabel"
      @ionChange="emit('select-all', $event.detail.checked)"
    />
    <ion-label>{{ countLabel }}</ion-label>
    <slot />
    <ion-button v-if="selectable" fill="clear" size="small" @click="emit('toggle-select-mode')">
      {{ translate(selectMode ? 'Done' : 'Select') }}
    </ion-button>
  </ion-list-header>
</template>

<script setup lang="ts">
import { translate } from '../core/i18n';
import { IonButton, IonCheckbox, IonLabel, IonListHeader } from '@ionic/vue';

withDefaults(defineProps<{
  selectable?: boolean;
  countLabel: string;
  selectAllLabel?: string;
  selectMode?: boolean;
  allSelected?: boolean;
  someSelected?: boolean;
}>(), { selectable: true });

const emit = defineEmits<{
  'select-all': [checked: boolean];
  'toggle-select-mode': [];
}>();
</script>

<style scoped>
.find-results-header {
  align-items: center;
  display: flex;
  gap: var(--spacer-xs);
  flex-wrap: wrap;
}
.find-results-header > ion-checkbox {
  margin-inline-end: var(--spacer-xs);
}
</style>
