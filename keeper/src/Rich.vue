<script setup lang="ts">
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { watch } from 'vue'
import { clean } from './model'
import { Bold, Italic, Heading2, List, Quote, RemoveFormatting } from 'lucide-vue-next'
const model = defineModel<string>({ required: true })
const editor = useEditor({
  extensions: [StarterKit.configure({ link: false })],
  content: clean(model.value),
  onUpdate: ({ editor }) => (model.value = editor.getHTML()),
})
watch(model, (value) => {
  if (editor.value && value !== editor.value.getHTML())
    editor.value.commands.setContent(clean(value), { emitUpdate: false })
})
</script>
<template>
  <div class="rich" v-if="editor">
    <div class="row toolbar" @mousedown.prevent>
      <button
        title="粗体"
        :class="{ on: editor.isActive('bold') }"
        @click="editor.chain().focus().toggleBold().run()"
      >
        <Bold />
      </button>
      <button title="斜体" @click="editor.chain().focus().toggleItalic().run()"><Italic /></button>
      <button title="小标题" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">
        <Heading2 />
      </button>
      <button title="列表" @click="editor.chain().focus().toggleBulletList().run()"><List /></button>
      <button title="引用" @click="editor.chain().focus().toggleBlockquote().run()"><Quote /></button>
      <button title="清除格式" @click="editor.chain().focus().unsetAllMarks().clearNodes().run()">
        <RemoveFormatting />
      </button>
    </div>
    <EditorContent :editor="editor" />
  </div>
</template>
