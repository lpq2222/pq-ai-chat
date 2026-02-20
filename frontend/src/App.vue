<script setup>
import { Setting } from '@element-plus/icons-vue'
</script>

<template>
  <div class="app-container">
    <el-container style="height: 100vh;">
      <!-- 顶部导航栏 -->
      <el-header class="app-header">
        <div class="header-placeholder"></div>
        <h2 class="app-title">前端练习</h2>
        <div class="user-info">
          <el-dropdown>
            <span class="el-dropdown-link">
              <el-icon class="el-icon--right"><Setting /></el-icon>
              系统设置
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item>个人中心</el-dropdown-item>
                <el-dropdown-item>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <!-- 主内容区，全宽 -->
      <el-main class="app-main">
        <router-view />
      </el-main>
    </el-container>
  </div>
</template>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  font-family: Arial, sans-serif;
}

.app-container {
  height: 100%;
}

.app-header {
  background-color: #fff;
  border-bottom: 1px solid #e6e6e6;
  display: flex;
  align-items: center;
  padding: 0 20px;
}

.header-placeholder {
  flex: 1;
}

.app-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.user-info {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.app-main {
  padding: 0;
  height: calc(100vh - 60px);
  background-color: #f5f7fa;
}
</style>

<style scoped>
/* 组件特定样式 */
.el-dropdown-link {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
}
</style>
