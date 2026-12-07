<template>
  <ion-item button router-direction="root" :router-link="isExactActive ? undefined : to" :aria-current="isExactActive ? 'page' : undefined">
    <slot />
  </ion-item>
</template>

<script setup lang="ts">
import { IonItem } from "@ionic/vue";
import { useLink } from "vue-router";

const props = defineProps<{ to: string }>();
const { isExactActive } = useLink(props);
</script>
