<template>
  <view class="hall">
    <view class="mast">
      <view class="signature"><text class="star">✧</text> 跑团手记</view>
      <button class="account" @tap="account">{{ session.user?.nickName || (isLoggedIn() ? '我的' : '登录') }}</button>
    </view>
    <view class="gateway">
      <view class="ornament"><text>✦</text></view>
      <view class="headline">今夜，你是谁？</view>
      <view class="paths">
        <button class="path" @tap="enterCards">
          <image class="art" src="/static/portal/memory.jpg" mode="aspectFill" />
          <view class="shade" />
          <view class="caption">
            <view class="role">玩家</view>
            <view class="name">前世记忆</view>
            <view class="tasks">创建角色 · 管理卡库 · 角色升级</view>
          </view>
          <view class="arrow">→</view>
        </button>
        <button class="path" @tap="enterKeeper">
          <image class="art" src="/static/portal/keeper.jpg" mode="aspectFill" />
          <view class="shade" />
          <view class="caption">
            <view class="role">主持人 · KP</view>
            <view class="name">守秘人的秘密屋</view>
            <view class="tasks">{{ desktop ? '剧情编辑 · 素材管理 · 现场主持' : '暗骰检定 · 先攻顺序 · 线索笔记' }}</view>
          </view>
          <view class="arrow">→</view>
        </button>
      </view>
    </view>
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { session, isLoggedIn } from '../../stores/session'
import { openCreateWizard } from '../../stores/createDraft'

let desktop = false
// #ifdef H5
desktop = window.innerWidth >= 900
// #endif

function account() {
  if (isLoggedIn()) uni.switchTab({ url: '/pages/mine/mine' })
  else uni.navigateTo({ url: '/pages/login/login' })
}

function enterCards() {
  if (isLoggedIn()) uni.switchTab({ url: '/pages/index/index' })
  else openCreateWizard()
}

function enterKeeper() {
  // #ifdef H5
  if (window.innerWidth >= 900) {
    window.location.assign('/keeper/')
    return
  }
  // #endif
  uni.navigateTo({ url: '/pages/keeper/keeper' })
}
</script>

<style lang="scss" scoped>
.hall {
  min-height: 100vh;
  box-sizing: border-box;
  padding: var(--status-bar-height, 0px) 6vw 48px;
  color: #332a21;
  background: radial-gradient(ellipse at 50% 38%, #fffcf4, #f4eee2 76%, #ede4d4);
}
.mast, .gateway { max-width: 1080px; margin: auto; }
.mast, .signature, .ornament, .arrow { display: flex; align-items: center; }
.mast { height: 80px; border-bottom: 1px solid #b4a38370; justify-content: space-between; }
.signature, .headline, .name { font-family: 'Songti SC', 'STSong', 'SimSun', serif; font-weight: 600; }
.signature { gap: 10px; font-size: 21px; letter-spacing: 3px; }
.star { font-size: 33px; color: #966631; }
button { margin: 0; padding: 0; background: transparent; border: 0; line-height: 1.5; }
button::after { border: 0; }
.account {
  color: #5b4428; border: 1px solid #ae9977; border-radius: 30px; font-size: 14px;
  padding: 7px 21px; max-width: 42%; text-overflow: ellipsis; white-space: nowrap;
}
.ornament { justify-content: center; color: #a57b42; margin: 5vh 0 8px; gap: 12px; }
.ornament::before, .ornament::after { content: ''; width: 62px; height: 1px; background: #cabb9f; }
.headline { text-align: center; font-size: clamp(30px, 3.5vw, 48px); letter-spacing: .1em; margin: 0 auto 4.5vh; }
.paths { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
.path {
  width: 100%; position: relative; height: clamp(350px, 42vw, 520px); overflow: hidden;
  border-radius: 18px; text-align: left; color: #fff8e8; background: #4a3627;
  box-shadow: 0 14px 32px #4b32162b, 0 2px 4px #36261321;
}
.path:last-child { background: #193932; }
.art, .shade { position: absolute; inset: 0; width: 100%; height: 100%; }
.art { transition: transform .6s; }
.shade { background: linear-gradient(transparent 31%, rgba(10,9,6,.12) 51%, rgba(11,12,11,.91) 100%); }
.caption { position: absolute; left: 7%; bottom: 7%; }
.role { font-size: 13px; color: #fae1af; letter-spacing: .16em; }
.name { font-size: clamp(25px, 3vw, 37px); letter-spacing: .04em; margin: 5px 0; }
.tasks { font-size: 14px; color: #f2e7d7; }
.arrow {
  justify-content: center; position: absolute; bottom: 8%; right: 6%; width: 42px; height: 42px;
  border: 1px solid #ffefd5a6; border-radius: 50%; font-size: 22px;
}
@media (hover: hover) {
  .path:hover .art { transform: scale(1.045); }
  .path:hover .arrow { background: #fff4dc; color: #35291d; }
}
@media (max-width: 760px) {
  .hall { padding: calc(var(--status-bar-height, 0px) + 4px) 5vw 24px; }
  /* #ifdef H5 */
  .hall { padding-bottom: 48px; }
  /* #endif */
  .mast { height: 60px; }
  .signature { font-size: 18px; }
  .ornament { margin-top: 16px; }
  .headline { margin-bottom: 20px; }
  .paths { grid-template-columns: 1fr; gap: 16px; }
  .path { height: clamp(222px, 33vh, 345px); border-radius: 14px; }
  .caption { left: 6%; bottom: 9%; }
  .tasks { font-size: 12px; }
  .name { font-size: 25px; margin: 2px 0; }
  .arrow { width: 33px; height: 33px; font-size: 18px; bottom: 10%; }
  .account { margin-right: var(--window-right, 0px); }
  /* #ifdef MP-WEIXIN */
  .account { margin-right: 95px; }
  /* #endif */
}
</style>
