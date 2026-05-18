/* TablePM VectorPM Pipeline Execution Graph (pipeline_graph.ts) */

export type StepStatus = 'Pending' | 'Running' | 'Complete' | 'Failed';

export interface WorkflowStep {
  name: string;
  status: StepStatus;
  percentComplete: number;
  elapsedMs: number;
  checkpointPath?: string;
  errorMessage?: string;
}

export class PipelineGraphManager {
  private steps: Map<string, WorkflowStep> = new Map();

  /**
   * Register a new pipeline definition
   */
  public initializePipeline(stepNames: string[]): void {
    this.steps.clear();
    for (const name of stepNames) {
      this.steps.set(name, {
        name,
        status: 'Pending',
        percentComplete: 0,
        elapsedMs: 0
      });
    }
  }

  /**
   * Update state of a single step based on dynamic NDJSON VM telemetry records
   */
  public updateStepState(stepName: string, updates: Partial<WorkflowStep>): void {
    const step = this.steps.get(stepName);
    if (step) {
      Object.assign(step, updates);
      console.log(`[PipelineGraph] Step state change: ${stepName} -> ${step.status} (${step.percentComplete}%)`);
    }
  }

  public getSteps(): WorkflowStep[] {
    return Array.from(this.steps.values());
  }
}
