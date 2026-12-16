export {
  type Label,
  type Project,
  type ProjectGroup,
  type ProjectMember,
  type Workflow,
  type WorkflowStatus,
} from './domain/project.entity';
export {
  PROJECT_EVENTS,
  type ProjectChangedEvent,
  type ProjectMemberEvent,
} from './domain/projects.events';
export { ProjectsFacade } from './projects.facade';
export { ProjectsModule } from './projects.module';
