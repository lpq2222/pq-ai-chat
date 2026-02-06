const http = require('http')
const https = require('https')
const dotenv = require('dotenv')

//加载.env里的变量
dotenv.config()

const API_KEY = process.env.ALIBABA_API_KEY
const PORT = process.env.PORT || 3000

const server = http.createServer((req, res) => {
    //处理CORS跨域请求
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'POST,GET,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    //处理预检请求
    if (req.method === 'OPTIONS') {
        res.statusCode = 200
        res.end()
        return
    }

    //健康检查路由
    if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ status: 'ok', message: 'Backend is running' }))
        return
    }

    //路由处理(AI对话接口)
    if (req.method === 'POST' && req.url === '/api/chat') {
        let body = ''
        //监听前端发来的数据块并进行拼接
        req.on('data', chunk => { body += chunk })

        //数据接收完毕后执行解析
        req.on('end', () => {
            try {
                const { messages } = JSON.parse(body)

                //调用转发函数，连接阿里云
                handleStreamRequest(messages, res)
            } catch (e) {
                res.statusCode = 400
                res.end(JSON.stringify({ error: 'JSON解析错误' }))
            }
        });
    } else {
        res.statusCode = 404
        res.end()
    }
})

/**
 * 核心功能：将请求转发给阿里云平台并实现流式响应
 * @param {Array} messages 对话消息列表
 * @param {Object} res 原始的服务器响应对象
 */
function handleStreamRequest(messages, res) {
    //准备发送给阿里云的请求体
    const requestData = JSON.stringify({
        model: 'qwen-flash',
        messages: messages,
        stream: true
    })

    //配置指向阿里云的HTTPS请求选项
    const options = {
        hostname: 'dashscope.aliyuncs.com',
        port: 443,
        path: '/compatible-mode/v1/chat/completions',//阿里云OpenAI兼容接口路径
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}` //身份验证头
        }
    }

    const aliReq = https.request(options, (aliRes) => {
        if(aliRes.statusCode!==200) {
            res.writeHead(aliRes.statusCode, {'Content-Type': 'application/json'})
            aliRes.pipe(res)
            return
        }
        
        //设置发往前端的响应头(SSE流式协议)
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        })

        console.log('--- 正在连接阿里云，开始转发流 ---')

        aliRes.pipe(res)
    })

    //处理请求错误，防止后端崩溃
    aliReq.on('error', (err) => {
        console.log('连接阿里云出错', err)
        res.end(`data: {"error":"AI 连接服务失败"}\n\n`)
    })

    aliReq.write(requestData)
    aliReq.end()
}

server.listen(PORT,()=>{
    console.log(`后端服务已启动`);
})