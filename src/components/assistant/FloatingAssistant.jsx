/**
 * ------------------------------------------------------------------
 * File Name   : FloatingAssistant.jsx
 * Module      : UI 组件
 * Description : 渲染右下角悬浮 AI 助手聊天窗口。
 * Responsibilities :
 *   - 控制聊天窗口展开和收起展示。
 *   - 展示本地聊天消息列表和输入框。
 *   - 将发送动作交给上层状态处理。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function FloatingAssistant({
  isOpen,
  chatMessages,
  message,
  onToggle,
  onClose,
  onMessageChange,
  onSend,
}) {
  return (
    <div className="floatingAssistant">
      {isOpen && (
        <section className="floatingChatPanel" aria-label="AI助手聊天窗口">
          <div className="floatingChatHeader">
            <div>
              <strong>AI助手</strong>
              <span>制造解决方案组</span>
            </div>
            <button onClick={onClose} aria-label="关闭AI助手">关闭</button>
          </div>

          <div className="floatingChatMessages" aria-live="polite">
            {chatMessages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`chatBubble ${item.role}`}>
                {item.text}
              </div>
            ))}
          </div>

          <div className="floatingChatComposer">
            <input
              value={message}
              onChange={(event) => onMessageChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onSend()
              }}
              placeholder="输入你的问题"
            />
            <button onClick={onSend}>发送</button>
          </div>
        </section>
      )}

      <button className="floatingAssistantButton" onClick={onToggle}>
        AI助手
      </button>
    </div>
  )
}
