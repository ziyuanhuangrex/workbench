/**
 * ------------------------------------------------------------------
 * File Name   : ScenarioWorkflowSelector.jsx
 * Module      : UI 组件
 * Description : 展示场景、工作流阶段和工作产出的三级筛选。
 * Responsibilities :
 *   - 渲染场景一级入口。
 *   - 根据工作流阶段展示可选工作产出。
 *   - 保持筛选路径的层级视觉表达。
 *
 * Dependencies :
 *   - pathUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { formatCurrentPath } from '../../utils/pathUtils.js'

export default function ScenarioWorkflowSelector({
  scenes,
  activeScene,
  workflowStages,
  workflowTasks,
  activeWorkflowStage,
  activeWorkflowTask,
  onSceneSelect,
  onStageSelect,
  onTaskSelect,
}) {
  const visibleTasks = activeWorkflowStage
    ? workflowTasks.filter((workflowTask) => workflowTask.workflowStageId === activeWorkflowStage.id)
    : []

  return (
    <section className="scenarioWorkflowPanel">
      <div className="sectionTitle compactTitle">
        <div>
          <p className="eyebrow">Scenario Workflow</p>
          <h2>场景工作流</h2>
        </div>
        <span>当前路径：{formatCurrentPath(activeScene, activeWorkflowStage, activeWorkflowTask)}</span>
      </div>

      <div className="workflowLevelBlock scenarioLevelBlock">
        <div className="workflowLevelTitle">
          <strong>选择场景</strong>
          <span>一级入口</span>
        </div>
        <div className="scenarioTabs" aria-label="场景选择">
          {scenes.map((scene) => (
            <button
              key={scene.id}
              className={scene.id === activeScene?.id ? 'scenarioTab active' : 'scenarioTab'}
              onClick={() => onSceneSelect(scene)}
            >
              <strong>{scene.name}</strong>
              <span>{scene.description}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="workflowLevelBlock stageLevelBlock">
        <div className="workflowLevelTitle">
          <strong>工作流阶段</strong>
          <span>可选筛选</span>
        </div>
        <div className="workflowStageTabs" aria-label="工作流阶段">
          {activeScene ? (
            workflowStages.map((workflowStage) => (
              <button
                key={workflowStage.id}
                className={
                  workflowStage.id === activeWorkflowStage?.id
                    ? 'workflowStageTab active'
                    : 'workflowStageTab'
                }
                onClick={() => onStageSelect(workflowStage)}
              >
                <strong>{workflowStage.name}</strong>
                <span>{workflowStage.description}</span>
              </button>
            ))
          ) : (
            <div className="workflowInlineEmpty">请选择一个场景后查看对应工作流阶段。</div>
          )}
        </div>
      </div>

      <div className="workflowLevelBlock outputLevelBlock">
        <div className="workflowLevelTitle">
          <strong>工作产出</strong>
          <span>可选标签</span>
        </div>
        <div className="fileTypeTags" aria-label="工作产出">
          {activeWorkflowStage ? (
            <>
              <button
                className={!activeWorkflowTask ? 'fileTypeTag active' : 'fileTypeTag'}
                onClick={() => onTaskSelect(null)}
              >
                全部工作产出
              </button>
              {visibleTasks.map((workflowTask) => (
                <button
                  key={workflowTask.id}
                  className={workflowTask.id === activeWorkflowTask?.id ? 'fileTypeTag active' : 'fileTypeTag'}
                  onClick={() => onTaskSelect(workflowTask)}
                >
                  {workflowTask.name}
                </button>
              ))}
            </>
          ) : (
            <div className="workflowInlineEmpty">选择工作流后可进一步筛选工作产出</div>
          )}
        </div>
      </div>
    </section>
  )
}
