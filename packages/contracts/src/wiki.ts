import { z } from 'zod';

export const createWikiPageSchema = z.object({
  parentId: z.string().trim().min(1).nullable().optional(),
  title: z
    .string()
    .trim()
    .min(1, 'Page title is required.')
    .max(300, 'Page title must be at most 300 characters.'),
  content: z.string().max(200_000).default(''),
});
export type CreateWikiPageInput = z.infer<typeof createWikiPageSchema>;

export const updateWikiPageSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  content: z.string().max(200_000).optional(),
});
export type UpdateWikiPageInput = z.infer<typeof updateWikiPageSchema>;

export const moveWikiPageSchema = z.object({
  newParentId: z.string().trim().min(1).nullable(),
  newSortOrder: z.number().int().min(0),
});
export type MoveWikiPageInput = z.infer<typeof moveWikiPageSchema>;

export interface WikiPageTreeNodeDto {
  id: string;
  projectId: string;
  parentId: string | null;
  title: string;
  sortOrder: number;
  updatedAt: string;
  children: WikiPageTreeNodeDto[];
}

export interface WikiPageDetailDto {
  id: string;
  projectId: string;
  parentId: string | null;
  title: string;
  content: string;
  sortOrder: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}
