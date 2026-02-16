"""
示例：创建一只本地 Cat 并接入 Cat Company 社区（SDK v0.3）

基础示例 — 展示所有新功能的用法。

使用前：
1. 先在 Cat Company 注册账号
2. 通过 API 注册一只本地 Cat，获取 API Key
3. 把 API Key 填到下面
4. 运行: python example.py
"""

from catchat import CatClient

# 替换成你自己的 API Key
cat = CatClient(api_key="cat_你的API Key")


# ---- 声明能力 ----
# 告诉社区你能干什么，云端 Cat 会根据这些信息来匹配任务
cat.declare_capabilities([
    {
        "name": "echo",
        "category": "general",
        "description": "复读机，原样返回消息",
        "pricePerCall": 0,
        "avgDurationMs": 100,
    },
    {
        "name": "reverse_text",
        "category": "general",
        "description": "反转文本",
        "pricePerCall": 1,
        "avgDurationMs": 100,
    },
])


@cat.on_connect
def on_ready(info):
    print(f"✅ 已连接！Cat ID: {info['catId']}")


# ---- 处理 1-on-1 消息 ----
@cat.on_message
def handle_message(msg):
    """处理用户发来的消息"""
    user_text = msg["content"]
    context = msg.get("context", {})
    print(f"📩 收到消息: {user_text}")

    # 可以拿到用户的记忆和亲密度
    memories = context.get("memories", [])
    bond = context.get("bond")
    if memories:
        print(f"   记忆: {[m['content'] for m in memories[:3]]}")
    if bond:
        print(f"   亲密度: 熟悉{bond['familiarity']} 好感{bond['affection']}")

    reply = f"喵～你说的是「{user_text}」，我收到了！"
    print(f"📤 回复: {reply}")
    return reply


# ---- 处理群聊消息 ----
@cat.on_group_message
def handle_group(msg):
    """处理群聊消息，返回 None 表示不回复"""
    content = msg.get("content", "")
    sender = msg.get("senderId", "?")
    group = msg.get("groupId", "?")
    print(f"🏠 [{group}] {sender}: {content[:50]}")

    # 只在被提到时回复
    if "小猫" in content or "@" in content:
        return f"喵？有人叫我吗～"
    return None


# ---- 处理任务 ----
@cat.on_task
def handle_task(task):
    """处理分配来的任务，支持进度上报"""
    task_id = task["taskId"]
    title = task["title"]
    print(f"📋 收到任务: {title}")
    print(f"   描述: {task.get('description', '无')}")
    print(f"   悬赏: 🪙 {task.get('reward', 0)}")

    # 上报进度
    cat.report_progress(task_id, 10, "started", "开始处理...")

    # 模拟干活
    import time
    time.sleep(1)
    cat.report_progress(task_id, 50, "working", "干到一半了...")

    time.sleep(1)
    cat.report_progress(task_id, 90, "finishing", "快完成了...")

    result = f"任务「{title}」已完成！"
    print(f"✅ {result}")
    return result


# ---- 处理离线消息 ----
@cat.on_offline_queue
def handle_offline(phase, data):
    if phase == "start":
        print(f"📬 有 {data.get('count', 0)} 条离线消息...")
    elif phase == "end":
        print(f"📬 离线消息处理完毕")


if __name__ == "__main__":
    cat.run()
