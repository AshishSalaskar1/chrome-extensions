import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  outDir: 'dist',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Bookmark Pro',
    description: 'Local-first bookmark manager: save fast, stay organized, never forget.',
    permissions: ['storage', 'tabs', 'activeTab', 'contextMenus', 'alarms', 'notifications', 'bookmarks'],
    host_permissions: ['http://localhost/*', 'http://127.0.0.1/*'],
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    omnibox: { keyword: 'bk' },
    commands: {
      'quick-save': {
        suggested_key: { default: 'Ctrl+Shift+S', mac: 'Command+Shift+S' },
        description: 'Quick save current page',
      },
    },
    action: { default_title: 'Bookmark Pro' },
  },
});
