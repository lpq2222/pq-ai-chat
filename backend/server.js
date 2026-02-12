const http = require('http');
const https = require('https');
const dotenv = require('dotenv');

// 加载环境变量
dotenv.config();

const API_KEY = process.env.ALIBABA_API_KEY;
const PORT = process.env.PORT || 3000;

// 创建与简化版服务器完全相同的HTTP服务器
const server = http.createServer((req, res) => {
  // 禁用 Nagle 算法，立即发送数据（不等待缓冲）
  req.socket.setNoDelay(true);
  
  // 设置CORS头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  // 处理OPTIONS请求
  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }
  
  // 只处理POST请求到/api/chat
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';
    
    // 接收请求体
    req.on('data', (chunk) => {
      body += chunk;
    });
    
    req.on('end', () => {
      try {
        const requestData = JSON.parse(body);
        const { messages } = requestData;
        
        console.log('=== 收到请求 ===');
        console.log('消息:', messages);
        
        // 所有请求都使用流式处理
        handleStreamRequest(messages, res);
      } catch (error) {
        console.error('解析请求体错误:', error);
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: '请求格式错误' }));
      }
    });
  } else if (req.method === 'GET' && req.url === '/health') {
    // 健康检查端点
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ status: 'ok', message: 'AI Chat API is running' }));
  } else {
    res.statusCode = 404;
    res.end();
  }
});

// 处理流式请求
function handleStreamRequest(messages, res) {
  const requestBody = {
    model: 'qwen-flash', // 修改为阿里云的模型名称
    messages: messages,
    stream: true
  };
  
  // 创建与简化版服务器完全相同的请求选项
 const options = {
  hostname: 'dashscope.aliyuncs.com',
  port: 443,
  path: '/compatible-mode/v1/chat/completions', // 必须改为 OpenAI 兼容路径
  method: 'POST',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`,
    'User-Agent': 'Node.js-Client',
    'Accept': '*/*'
  }
};
  
  console.log('发送到MaaS的请求体:', JSON.stringify(requestBody, null, 2));
  
  // 创建请求（手动处理流式数据，避免缓冲）
  const maasReq = https.request(options, (maasRes) => {
    console.log('\n=== MaaS API 响应 ===');
    console.log('状态码:', maasRes.statusCode);
    
    // 禁用响应流的缓冲
    maasRes.socket.setNoDelay(true);
    
    // 立即设置SSE响应头（在收到任何数据前）
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Transfer-Encoding': 'chunked'
    });
    
    let chunkCount = 0;
    
    // 手动处理每个数据块，立即转发（不使用 pipe，避免缓冲）
    maasRes.on('data', (chunk) => {
      chunkCount++;
      const chunkStr = chunk.toString();
      console.log(`[${chunkCount}] 收到并转发数据块 (${chunk.length} 字节):`, chunkStr.substring(0, 100));
      
      // 立即写入响应
      const written = res.write(chunk);
      console.log(`✓ 数据块 [${chunkCount}] 已写入，缓冲区状态:`, written ? '可写' : '已满');
    });
    
    // 响应结束时记录日志
    maasRes.on('end', () => {
      console.log(`\n✅ 响应结束，共处理 ${chunkCount} 个数据块`);
      res.end();
    });
    
    // 处理响应错误
    maasRes.on('error', (error) => {
      console.error('❌ MaaS响应错误:', error);
      res.end();
    });
  });
  
  // 错误处理
  maasReq.on('error', (error) => {
    console.error('\n=== 请求错误 ===');
    console.error('错误:', error);
    
    res.write(`data: {"error": "流式请求失败：${error.message}"} \n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  });
  
  // 超时处理
  maasReq.on('timeout', () => {
    console.error('\n=== 请求超时 ===');
    maasReq.destroy();
    
    res.write(`data: {"error": "请求超时"} \n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  });
  
  // 发送请求体
  maasReq.write(JSON.stringify(requestBody));
  maasReq.end();
  
  console.log('\n=== 请求已发送 ===');
}

// 启动服务器
server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
