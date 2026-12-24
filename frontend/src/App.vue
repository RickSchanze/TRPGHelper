<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { refreshMe } from './stores/session'

onLaunch(() => {
  void refreshMe()
})
</script>

<style lang="scss">
@use './styles/popup-motion';

/* 车卡向导样式放这里（全局）：页面级样式会被 uni-app 套上 data-v 作用域，
   而各步骤已拆成子组件，子组件内部元素不会带页面的 data-v，样式会失效。
   这里所有规则都包在 .create-wizard 下，不会影响其它页面。 */
@import './styles/create-wizard.scss';

page {
  background: $trpg-bg;
  color: $trpg-ink;
  font-size: 28rpx;
  line-height: 1.6;
}

.page {
  min-height: 100vh;
  padding: 32rpx 32rpx 160rpx;
  box-sizing: border-box;
}

.card {
  background: #fffdf8;
  border: 2rpx solid $trpg-line;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
}

.badge {
  font-size: 22rpx;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  line-height: 1.4;
  background: #eee7da;
  color: #6b5f4d;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  border-radius: 999rpx;
  font-size: 30rpx;
  background: $trpg-accent;
  color: #fffaf0;
}

.btn-plain {
  background: transparent;
  border: 2rpx solid $trpg-accent;
  color: $trpg-accent;
}

.btn:active {
  opacity: 0.85;
}

.muted {
  color: $trpg-muted;
}

/* ---------- 桌面浏览器（H5）适配 ---------- */
@media (min-width: 900px) {
  /* 桌面用固定顶栏，隐藏小程序式导航条和底部 tabBar */
  uni-page-head {
    display: none !important;
  }

  uni-tabbar {
    display: none !important;
  }

  page {
    font-size: 15px;
  }

  .page {
    max-width: 1100px;
    margin: 0 auto;
    padding: 112px 40px 80px;
  }

  .card {
    border-width: 1px;
    border-radius: 14px;
    padding: 24px;
    margin-bottom: 20px;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 28px rgba(91, 70, 54, 0.1);
  }

  .btn {
    height: 48px;
    font-size: 15px;
    border-radius: 999px;
  }

  button.btn {
    border: none;
  }

  .btn:hover {
    opacity: 0.92;
  }

  .badge {
    font-size: 12px;
    padding: 2px 12px;
    border-radius: 999px;
  }
}
.r5-choice-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
@media (min-width: 900px) {
  .r5-choice-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
