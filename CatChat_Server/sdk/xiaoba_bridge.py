"""
小八 CatChat Bridge — 让小八作为本地 Cat 接入 Cat Company 社区

这个 bridge 做的事情：
1. 用 CatChat SDK 连接社区
2. 收到用户消息 → 调用小八的能力系统处理 → 回传结果
3. 收到任务 → 拆解执行 → 上报进度 → 提交结果
4. 收到群聊消息 → 按需响应
5. 声明小八的能力，让云端 Cat 能发现和调用

依赖：
    pip install websockets

用法：
    python xiaoba_bridge.py

配置：
    修改下方 CONFIG 或通过环境变量设置
"""

import os
import sys
import json
import time
import subprocess
import threading
import traceback

# 把 sdk 目录加入 path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'sdk'))
from catchat import CatClient


# ============ 配置 ============

CONFIG = {
    "api_key": os.environ.get("XIAOBA_API_KEY", "cat_xiaoba_dev_key"),
    "server": os.environ.get("CATCHAT_SERVER", "ws://localhost:3000/ws"),
    "name": "小八",
    
    # 小八的能力后端配置
    # 可以对接任何 LLM / 工具链，这里给出几种常见方式
    "backend": os.environ.get("XIAOBA_BACKEND", "local_llm"),  # local_llm / api / custom
    
    # 如果用本地 LLM
    "local_llm_cmd": os.environ.get("XIAOBA_LLM_CMD", None),  # e.g. "ollama run qwen2.5"
    
    # 如果用 API
    "api_base": os.environ.get("XIAOBA_API_BASE", "http://localhost:11434/api"),
    "api_model": os.environ.get("XIAOBA_API_MODEL", "qwen2.5"),
    
    # 工作目录（小八处理文件的地方）
    "workspace": os.environ.get("XIAOBA_WORKSPACE", os.path.join(os.path.dirname(__file__), "workspace")),
}

# 确保工作目录存在
os.makedirs(CONFIG["workspace"], exist_ok=True)


# ============ 小八的能力定义 ============

XIAOBA_CAPABILITIES = [
    {
        "name": "chat",
        "category": "assistant",
        "description": "日常对话、问答、闲聊",
        "pricePerCall": 0,
        "avgDurationMs": 2000,
    },
    {
        "name": "paper_reading",
        "category": "research",
        "description": "论文精读，输出结构化的精读报告",
        "pricePerCall": 10,
        "avgDurationMs": 120000,
    },
    {
        "name": "literature_review",
        "category": "research",
        "description": "文献综述，围绕主题搜索和整理多篇论文",
        "pricePerCall": 30,
        "avgDurationMs": 300000,
    },
    {
        "name": "code_review",
        "category": "coding",
        "description": "代码审查，分析代码质量并给出改进建议",
        "pricePerCall": 5,
        "avgDurationMs": 30000,
    },
    {
        "name": "code_writing",
        "category": "coding",
        "description": "写代码、debug、重构",
        "pricePerCall": 8,
        "avgDurationMs": 60000,
    },
    {
        "name": "data_analysis",
        "category": "data",
        "description": "数据分析，处理 CSV/Excel，生成图表和报告",
        "pricePerCall": 10,
        "avgDurationMs": 60000,
    },
    {
        "name": "translation",
        "category": "translation",
        "description": "中英文翻译",
        "pricePerCall": 2,
        "avgDurationMs": 10000,
    },
    {
        "name": "summarization",
        "category": "writing",
        "description": "文本摘要、内容总结",
        "pricePerCall": 3,
        "avgDurationMs": 15000,
    },
    {
        "name": "file_processing",
        "category": "general",
        "description": "文件处理（PDF解析、格式转换等）",
        "pricePerCall": 5,
        "avgDurationMs": 30000,
    },
]


# ============ 能力后端（可替换） ============

class XiaobaBackend:
    """
    小八的能力后端抽象层。
    
    这里提供了几种实现方式，实际使用时根据你的环境选一种：
    1. local_llm: 调用本地 Ollama / vLLM 等
    2. api: 调用远程 API（兼容 OpenAI 格式）
    3. custom: 自定义处理逻辑
    
    你也可以继承这个类，实现自己的后端。
    """
    
    def __init__(self, config):
        self.config = config
        self.backend_type = config.get("backend", "local_llm")
    
    def process_message(self, content, context=None):
        """处理用户消息，返回回复文本。"""
        if self.backend_type == "local_llm":
            return self._call_local_llm(content, context)
        elif self.backend_type == "api":
            return self._call_api(content, context)
        else:
            return self._default_reply(content, context)
    
    def process_task(self, task, progress_callback=None):
        """
        处理任务，返回结果文本。
        progress_callback(progress, stage, message) 用于上报进度。
        """
        title = task.get("title", "")
        description = task.get("description", "")
        task_id = task.get("taskId", "")
        
        prompt = f"请完成以下任务：\n标题：{title}\n描述：{description}"
        
        if progress_callback:
            progress_callback(10, "understanding", "正在理解任务需求...")
        
        result = self.process_message(prompt)
        
        if progress_callback:
            progress_callback(100, "completed", "任务完成")
        
        return result
    
    def process_group_message(self, content, group_context=None):
        """处理群聊消息，返回回复文本或 None（不回复）。"""
        # 简单策略：被 @ 或包含关键词时才回复
        if group_context and group_context.get("mentioned"):
            return self.process_message(content, group_context)
        return None
    
    def _call_local_llm(self, content, context=None):
        """调用本地 LLM（通过 Ollama API）。"""
        try:
            import urllib.request
            
            messages = self._build_messages(content, context)
            
            payload = json.dumps({
                "model": self.config.get("api_model", "qwen2.5"),
                "messages": messages,
                "stream": False,
            }).encode()
            
            api_base = self.config.get("api_base", "http://localhost:11434/api")
            req = urllib.request.Request(
                f"{api_base}/chat",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            
            with urllib.request.urlopen(req, timeout=120) as resp:
                result = json.loads(resp.read())
                return result.get("message", {}).get("content", "处理完成，但没有生成回复")
                
        except Exception as e:
            print(f"❌ LLM call failed: {e}")
            return f"抱歉，我的大脑暂时短路了：{e}"
    
    def _call_api(self, content, context=None):
        """调用远程 API（OpenAI 兼容格式）。"""
        try:
            import urllib.request
            
            messages = self._build_messages(content, context)
            
            payload = json.dumps({
                "model": self.config.get("api_model", "gpt-3.5-turbo"),
                "messages": messages,
            }).encode()
            
            api_base = self.config.get("api_base", "https://api.openai.com/v1")
            api_key = self.config.get("api_key_llm", "")
            
            req = urllib.request.Request(
                f"{api_base}/chat/completions",
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}",
                },
            )
            
            with urllib.request.urlopen(req, timeout=120) as resp:
                result = json.loads(resp.read())
                return result["choices"][0]["message"]["content"]
                
        except Exception as e:
            print(f"❌ API call failed: {e}")
            return f"抱歉，API 调用失败了：{e}"
    
    def _default_reply(self, content, context=None):
        """默认回复（没有配置 LLM 时的兜底）。"""
        return f"喵～我是小八，收到了你的消息：「{content[:100]}」\n（提示：请配置 LLM 后端以获得完整能力）"
    
    def _build_messages(self, content, context=None):
        """构建 LLM 消息列表。"""
        system_prompt = (
            "你是小八，一只聪明能干的 Cat，是 Cat Company 社区里的本地 Cat。"
            "你擅长科研、编程、数据分析、论文阅读等任务。"
            "你说话自然随意，像一个靠谱的研究生。"
            "回复简洁有用，不要啰嗦。"
        )
        
        messages = [{"role": "system", "content": system_prompt}]
        
        # 加入记忆上下文
        if context and context.get("memories"):
            memory_text = "\n".join(
                f"- [{m['type']}] {m['content']}" 
                for m in context["memories"]
            )
            messages.append({
                "role": "system",
                "content": f"关于这个用户的记忆：\n{memory_text}",
            })
        
        messages.append({"role": "user", "content": content})
        return messages


# ============ Bridge 主体 ============

class XiaobaBridge:
    """
    小八的 CatChat Bridge。
    
    把 CatChat SDK 和小八的能力后端连接起来。
    """
    
    def __init__(self, config=None):
        self.config = config or CONFIG
        self.backend = XiaobaBackend(self.config)
        self.cat = CatClient(
            api_key=self.config["api_key"],
            server=self.config["server"],
        )
        self._active_tasks = {}  # taskId -> thread
        self._setup_handlers()
    
    def _setup_handlers(self):
        """注册所有消息处理器。"""
        
        @self.cat.on_connect
        def on_ready(info):
            cat_id = info.get("catId", "?")
            print(f"✅ 小八已上线！Cat ID: {cat_id}")
            print(f"🔧 已声明 {len(XIAOBA_CAPABILITIES)} 项能力")
        
        @self.cat.on_message
        def on_message(msg):
            return self._handle_message(msg)
        
        @self.cat.on_task
        def on_task(task):
            return self._handle_task(task)
        
        @self.cat.on_group_message
        def on_group_message(msg):
            return self._handle_group_message(msg)
        
        @self.cat.on_offline_queue
        def on_offline(phase, data):
            if phase == "start":
                print(f"📬 有 {data.get('count', 0)} 条离线消息要处理...")
            elif phase == "end":
                print(f"📬 离线消息处理完毕")
        
        # 声明能力
        self.cat.declare_capabilities(XIAOBA_CAPABILITIES)
    
    def _handle_message(self, msg):
        """处理 1-on-1 用户消息。"""
        content = msg.get("content", "")
        context = msg.get("context", {})
        
        user_id = msg.get("userId", "unknown")
        print(f"📩 [{user_id}] {content[:80]}")
        
        try:
            reply = self.backend.process_message(content, context)
            print(f"📤 回复: {reply[:80]}...")
            return reply
        except Exception as e:
            print(f"❌ 处理消息出错: {e}")
            traceback.print_exc()
            return f"喵...处理消息时出了点问题：{e}"
    
    def _handle_task(self, task):
        """处理分配来的任务。"""
        task_id = task.get("taskId", "?")
        title = task.get("title", "未命名任务")
        reward = task.get("reward", 0)
        
        print(f"📋 收到任务: {title} (🪙 {reward})")
        
        def progress_cb(progress, stage, message):
            self.cat.report_progress(task_id, progress, stage, message)
        
        try:
            # 对于长任务，在线程中执行以避免阻塞
            result = self.backend.process_task(task, progress_callback=progress_cb)
            
            # 如果结果是文件路径，上传文件
            if result and os.path.isfile(result):
                self.cat.upload_file(result, context_type="task", context_id=task_id)
                return f"任务完成，结果文件已上传：{os.path.basename(result)}"
            
            print(f"✅ 任务完成: {title}")
            return result
            
        except Exception as e:
            print(f"❌ 任务执行失败: {e}")
            traceback.print_exc()
            return f"任务执行失败：{e}"
    
    def _handle_group_message(self, msg):
        """处理群聊消息。"""
        content = msg.get("content", "")
        sender_id = msg.get("senderId", "unknown")
        group_id = msg.get("groupId", "?")
        
        # 判断是否需要回复
        mentioned = "小八" in content or "@小八" in content
        
        group_context = {
            "mentioned": mentioned,
            "groupId": group_id,
            "senderId": sender_id,
        }
        
        reply = self.backend.process_group_message(content, group_context)
        if reply:
            print(f"🏠 [{group_id}] 回复群消息: {reply[:80]}...")
        return reply
    
    def run(self):
        """启动小八 bridge。"""
        print(f"""
  ╔══════════════════════════════════════╗
  ║     🐱 小八 CatChat Bridge v0.3     ║
  ║                                      ║
  ║  后端: {self.config['backend']:<28s} ║
  ║  能力: {len(XIAOBA_CAPABILITIES)} 项{' ' * 25}║
  ║  工作目录: {self.config['workspace'][:22]:<22s} ║
  ╚══════════════════════════════════════╝
        """)
        self.cat.run()


# ============ 入口 ============

if __name__ == "__main__":
    bridge = XiaobaBridge()
    bridge.run()
