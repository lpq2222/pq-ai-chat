<template>
  <el-container class="layout-container">
    <el-aside width="240px" class="aside">
      <div class="logo-title">PQ AI CHAT</div>
      <el-menu
        default-active="/ai"
        class="el-menu-vertical"
        router
      >
        <el-menu-item index="/ai">
          <el-icon><ChatLineRound /></el-icon>
          <span>智能对话</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="header-content">
          <span>Qwen-Flash 正在运行</span>
        </div>
      </el-header>

      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
// 引入图标
import { ChatLineRound } from '@element-plus/icons-vue'
</script>

<style>
/* 全局样式，去掉默认边距 */
body {
  margin: 0;
  padding: 0;
  overflow: hidden;
}

.layout-container {
  height: 100vh;
}

.aside {
  background-color: #304156;
  color: #fff;
}

.logo-title {
  padding: 20px;
  font-size: 20px;
  font-weight: bold;
  text-align: center;
  background: #2b2f3a;
}

.header {
  background-color: #fff;
  border-bottom: 1px solid #dcdfe6;
  display: flex;
  align-items: center;
}

.header-content span {
  color: #409EFF; 
  font-weight: bold;   
  font-size: 14px;     
}

.header-content {
  display: flex;
  align-items: center;
  gap: 10px;
}

.main {
  background-color: #f0f2f5;
  padding: 0; 
}
</style>