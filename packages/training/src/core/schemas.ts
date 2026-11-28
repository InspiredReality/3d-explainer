import { z } from 'zod';

export const NODE_IDS = ['scanner', 'intake', 'prioritize', 'sla', 'ticket', 'approval'] as const;
export const ACTION_IDS = ['highlight', 'pulse', 'flow'] as const;

export const NodeIdSchema = z.enum(NODE_IDS);
export const ActionIdSchema = z.enum(ACTION_IDS);

export const SceneSchema = z
  .object({ node: NodeIdSchema, action: ActionIdSchema, label: z.string().optional() })
  .strict();

export const QuizSchema = z
  .object({
    question: z.string(),
    options: z.array(z.string()).min(2),
    answer: z.number().int().nonnegative(),
  })
  .strict()
  .refine((q) => q.answer < q.options.length, { message: 'quiz answer index is out of range' });

export const VarValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const stepId = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'step id must be lowercase letters, digits and dashes');

export const StepMetaSchema = z
  .object({
    id: stepId,
    scene: SceneSchema.optional(),
    quiz: QuizSchema.optional(),
    after: z.string().optional(),
  })
  .strict();

export const ModuleFrontMatterSchema = z
  .object({
    id: z.string().min(1),
    kind: z.literal('module'),
    version: z.number().int().positive(),
    title: z.string().min(1),
    vars: z.record(z.string(), VarValueSchema).default({}),
    sources: z.array(z.string()).default([]),
    verified: z.boolean(),
    steps: z.array(StepMetaSchema).min(1),
  })
  .strict();

export const ExtensionFrontMatterSchema = z
  .object({
    id: z.string().min(1),
    kind: z.literal('extension'),
    target: z.string().min(1),
    sources: z.array(z.string()).default([]),
    verified: z.boolean(),
    steps: z.array(StepMetaSchema).min(1),
  })
  .strict();

export const ManifestSchema = z
  .object({ baselineVersion: z.number().int().positive(), modules: z.array(z.string()).min(1) })
  .strict();

const AnswerSchema = z.union([z.string(), z.boolean(), z.array(z.string())]);

const questionBase = { id: z.string().min(1), label: z.string().min(1) };
export const QuestionSchema = z.discriminatedUnion('type', [
  z.object({ ...questionBase, type: z.literal('boolean'), default: z.boolean() }).strict(),
  z
    .object({ ...questionBase, type: z.literal('single'), options: z.array(z.string()).min(2), default: z.string() })
    .strict(),
  z
    .object({
      ...questionBase,
      type: z.literal('multi'),
      options: z.array(z.string()).min(1),
      default: z.array(z.string()),
    })
    .strict(),
]);

export const QuestionnaireSchema = z
  .object({ version: z.number().int().positive(), questions: z.array(QuestionSchema) })
  .strict()
  .superRefine((q, ctx) => {
    const seen = new Set<string>();
    q.questions.forEach((question, i) => {
      if (seen.has(question.id)) {
        ctx.addIssue({ code: 'custom', path: ['questions', i, 'id'], message: `duplicate question id "${question.id}"` });
      }
      seen.add(question.id);
      if (question.type === 'single' && !question.options.includes(question.default)) {
        ctx.addIssue({ code: 'custom', path: ['questions', i, 'default'], message: 'default is not one of the options' });
      }
      if (question.type === 'multi' && !question.default.every((d) => question.options.includes(d))) {
        ctx.addIssue({ code: 'custom', path: ['questions', i, 'default'], message: 'default has a value that is not an option' });
      }
    });
  });

export const ChangeSchema = z.discriminatedUnion('op', [
  z
    .object({
      module: z.string(),
      op: z.literal('set'),
      vars: z.record(z.string(), VarValueSchema),
      baseVersion: z.number().int().positive().optional(),
      why: z.string().optional(),
    })
    .strict(),
  z
    .object({
      module: z.string(),
      op: z.literal('extend'),
      file: z.string(),
      baseVersion: z.number().int().positive().optional(),
      why: z.string().optional(),
    })
    .strict(),
  z
    .object({
      module: z.string(),
      op: z.literal('replace'),
      file: z.string(),
      baseVersion: z.number().int().positive().optional(),
      why: z.string().optional(),
    })
    .strict(),
]);

const WhenValueSchema = z.union([z.string(), z.number(), z.boolean(), z.object({ includes: z.string() }).strict()]);

export const RuleSchema = z
  .object({
    id: z.string().min(1),
    when: z.record(z.string(), WhenValueSchema),
    why: z.string().min(1),
    priority: z.number().int().optional(),
    changes: z.array(ChangeSchema).min(1),
  })
  .strict();

export const RulesFileSchema = z.object({ rules: z.array(RuleSchema) }).strict();

export const ProfileSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    baselineVersion: z.number().int().positive(),
    answers: z.record(z.string(), AnswerSchema),
    changes: z.array(ChangeSchema).default([]),
  })
  .strict();

export type Scene = z.infer<typeof SceneSchema>;
export type Quiz = z.infer<typeof QuizSchema>;
export type VarValue = z.infer<typeof VarValueSchema>;
export type NodeId = z.infer<typeof NodeIdSchema>;
export type ActionId = z.infer<typeof ActionIdSchema>;
export type StepMeta = z.infer<typeof StepMetaSchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type QuestionnaireDefinition = z.infer<typeof QuestionnaireSchema>;
export type Answer = z.infer<typeof AnswerSchema>;
export type Answers = Record<string, Answer>;
export type Change = z.infer<typeof ChangeSchema>;
export type Rule = z.infer<typeof RuleSchema>;
export type RulesFile = z.infer<typeof RulesFileSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
