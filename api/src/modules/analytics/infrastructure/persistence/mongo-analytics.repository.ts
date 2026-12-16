import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  PerformanceSettingsDto,
  ProjectTargetsDto,
} from '@ktask/contracts';
import type { AnalyticsStoreRepository } from '../../application/ports/analytics.repository';
import {
  PERF_ALERT_MODEL_NAME,
  PERF_SETTINGS_MODEL_NAME,
  PERF_SNAPSHOT_MODEL_NAME,
  type PerformanceAlertDocument,
  type PerformanceSettingsDocument,
  type PerformanceSnapshotDocument,
  PROJECT_TARGET_MODEL_NAME,
  type ProjectTargetsDocument,
} from './analytics.schemas';

const DEFAULT_SETTINGS: PerformanceSettingsDto = {
  timezone: 'Asia/Ho_Chi_Minh',
  onTimeWeight: 30,
  qualityWeight: 30,
  outputWeight: 25,
  overdueControlWeight: 15,
  wipCapPerMember: 3,
};

@Injectable()
export class MongoAnalyticsStoreRepository implements AnalyticsStoreRepository {
  constructor(
    @InjectModel(PERF_SETTINGS_MODEL_NAME)
    private readonly settingsModel: Model<PerformanceSettingsDocument>,
    @InjectModel(PERF_SNAPSHOT_MODEL_NAME)
    private readonly snapshotModel: Model<PerformanceSnapshotDocument>,
    @InjectModel(PERF_ALERT_MODEL_NAME)
    private readonly alertModel: Model<PerformanceAlertDocument>,
    @InjectModel(PROJECT_TARGET_MODEL_NAME)
    private readonly targetsModel: Model<ProjectTargetsDocument>,
  ) {}

  async getSettings(): Promise<PerformanceSettingsDto> {
    const doc = await this.settingsModel
      .findOne({})
      .lean<PerformanceSettingsDocument>()
      .exec();
    if (!doc) return { ...DEFAULT_SETTINGS };
    return {
      timezone: doc.timezone,
      onTimeWeight: doc.on_time_weight,
      qualityWeight: doc.quality_weight,
      outputWeight: doc.output_weight,
      overdueControlWeight: doc.overdue_control_weight,
      wipCapPerMember: doc.wip_cap_per_member,
    };
  }

  async saveSettings(
    id: string,
    input: PerformanceSettingsDto,
  ): Promise<PerformanceSettingsDto> {
    const now = new Date();
    const updated = await this.settingsModel
      .findOneAndUpdate(
        {},
        {
          $set: {
            timezone: input.timezone,
            on_time_weight: input.onTimeWeight,
            quality_weight: input.qualityWeight,
            output_weight: input.outputWeight,
            overdue_control_weight: input.overdueControlWeight,
            wip_cap_per_member: input.wipCapPerMember,
            updated_at: now,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<PerformanceSettingsDocument>()
      .exec();
    if (!updated) {
      await this.settingsModel.create({
        _id: id,
        timezone: input.timezone,
        on_time_weight: input.onTimeWeight,
        quality_weight: input.qualityWeight,
        output_weight: input.outputWeight,
        overdue_control_weight: input.overdueControlWeight,
        wip_cap_per_member: input.wipCapPerMember,
        updated_at: now,
      });
    }
    return input;
  }

  async getProjectTargets(projectId: string): Promise<ProjectTargetsDto> {
    const doc = await this.targetsModel
      .findOne({ project_id: projectId })
      .lean<ProjectTargetsDocument>()
      .exec();
    return {
      projectId,
      wipPerMemberTarget: doc?.wip_per_member_target ?? null,
      throughputPerWeekTarget: doc?.throughput_per_week_target ?? null,
      cycleTimeDaysTarget: doc?.cycle_time_days_target ?? null,
    };
  }

  async saveProjectTargets(
    id: string,
    projectId: string,
    input: Omit<ProjectTargetsDto, 'projectId'>,
  ): Promise<ProjectTargetsDto> {
    const now = new Date();
    const updated = await this.targetsModel
      .findOneAndUpdate(
        { project_id: projectId },
        {
          $set: {
            wip_per_member_target: input.wipPerMemberTarget,
            throughput_per_week_target: input.throughputPerWeekTarget,
            cycle_time_days_target: input.cycleTimeDaysTarget,
            updated_at: now,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<ProjectTargetsDocument>()
      .exec();
    if (!updated) {
      await this.targetsModel.create({
        _id: id,
        project_id: projectId,
        wip_per_member_target: input.wipPerMemberTarget,
        throughput_per_week_target: input.throughputPerWeekTarget,
        cycle_time_days_target: input.cycleTimeDaysTarget,
        updated_at: now,
      });
    }
    return { projectId, ...input };
  }

  async saveSnapshot(input: {
    id: string;
    projectId: string;
    userId: string | null;
    snapshotDate: string;
    healthScore: number;
    openCount: number;
    inProgressCount: number;
    overdueCount: number;
  }): Promise<void> {
    await this.snapshotModel.create({
      _id: input.id,
      project_id: input.projectId,
      user_id: input.userId,
      snapshot_date: input.snapshotDate,
      health_score: input.healthScore,
      open_count: input.openCount,
      in_progress_count: input.inProgressCount,
      overdue_count: input.overdueCount,
      created_at: new Date(),
    });
  }

  async wasAlertSentWithinDays(
    userId: string,
    alertType: string,
    days: number,
  ): Promise<boolean> {
    const cutoff = new Date(Date.now() - days * 86_400_000);
    const found = await this.alertModel
      .exists({
        user_id: userId,
        alert_type: alertType,
        sent_at: { $gte: cutoff },
      })
      .exec();
    return found !== null;
  }

  async recordAlertSent(
    id: string,
    userId: string,
    alertType: string,
  ): Promise<void> {
    await this.alertModel.create({
      _id: id,
      user_id: userId,
      alert_type: alertType,
      sent_at: new Date(),
    });
  }
}
