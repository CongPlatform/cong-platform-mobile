import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import CommunityMediaEditor from "@/components/community/CommunityMediaEditor";
import CommunityMentionInput from "@/components/community/CommunityMentionInput";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useSession } from "@/context/SessionContext";
import { listCollaborationProfiles, type CollaborationProfile } from "@/services/collaborationProfileService";
import {
  createCommunityPostApi,
  deleteCommunityMediaApi,
  getCommunityPublishingOrganizations,
  updateCommunityPostApi,
} from "@/services/communityApiService";
import {
  type CreateCommunityPostInput,
  type CommunityArea,
  type CommunityLinkPreview,
  type CommunityMedia,
  type CommunityMention,
  type CommunityCreatePostType,
  type CommunityPost,
  type CommunitySurveyQuestionDraft,
  type CommunitySurveyQuestionType,
  type CommunityTargetRole,
  type EngagementMode,
  type RequestDetails,
  type RequestType,
  type ResearchParticipationMode,
  type ResearchType,
  type ResourceType,
  type UpdateEntityType,
} from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { brazilianDateToIsoDate, isoDateToBrazilian, maskBrazilianDate } from "@/utils/brazilianDate";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Props = {
  audienceRole?: string;
  initialKind?: CommunityCreatePostType;
  initialPost?: CommunityPost | null;
  defaultOpen?: boolean;
  onCreated?: (post: CommunityPost) => void;
  onUpdated?: (post: CommunityPost) => void;
  onClose?: () => void;
};

type Choice = {
  id: string;
  label: string;
  icon?: string;
};

const POST_TYPES: Array<{
  id: CommunityCreatePostType;
  label: string;
  helper: string;
  icon: string;
}> = [
    { id: "general", label: "Publicação", helper: "Ideia, relato ou experiência", icon: "article" },
    { id: "question", label: "Pergunta", helper: "Abra uma discussão objetiva", icon: "help-outline" },
    { id: "request", label: "Solicitação", helper: "Peça ajuda à comunidade", icon: "volunteer-activism" },
    { id: "research", label: "Pesquisa", helper: "Convide pessoas para participar", icon: "search" },
    { id: "update", label: "Atualização", helper: "Mostre o avanço de algo", icon: "trending-up" },
    { id: "resource", label: "Recurso", helper: "Compartilhe algo reutilizável", icon: "inventory-2" },
    { id: "announcement", label: "Comunicado", helper: "Divulgue uma informação importante", icon: "campaign" },
  ];

const POST_AREAS: Array<{ id: CommunityArea; label: string }> = [
  { id: "desenvolvimento", label: "Desenvolvimento" },
  { id: "design", label: "Design" },
  { id: "pesquisa", label: "Pesquisa" },
  { id: "documentacao", label: "Documentação" },
  { id: "voluntariado", label: "Voluntariado" },
  { id: "ongs", label: "ONGs" },
];

const GENERAL_TYPES: Choice[] = [
  { id: "comment", label: "Comentário" },
  { id: "idea", label: "Ideia" },
  { id: "experience", label: "Experiência" },
];

const REQUEST_TYPES: Array<{
  id: RequestType;
  label: string;
  area: CommunityArea;
  defaultRole: CommunityTargetRole;
}> = [
    { id: "module", label: "Módulo", area: "desenvolvimento", defaultRole: "developer" },
    { id: "development", label: "Desenvolvimento", area: "desenvolvimento", defaultRole: "developer" },
    { id: "design", label: "Design", area: "design", defaultRole: "designer" },
    { id: "marketing", label: "Marketing", area: "ongs", defaultRole: "all" },
    { id: "translation", label: "Tradução", area: "documentacao", defaultRole: "translator" },
    { id: "documentation", label: "Documentação", area: "documentacao", defaultRole: "all" },
    { id: "research_support", label: "Apoio em pesquisa", area: "pesquisa", defaultRole: "all" },
    { id: "volunteering", label: "Voluntariado", area: "voluntariado", defaultRole: "volunteer" },
    { id: "other", label: "Outro", area: "ongs", defaultRole: "all" },
  ];

const ENGAGEMENT_MODES: Array<{ id: EngagementMode; label: string }> = [
  { id: "remote", label: "Remoto" },
  { id: "in_person", label: "Presencial" },
  { id: "hybrid", label: "Híbrido" },
  { id: "flexible", label: "Flexível" },
];

const RESEARCH_TYPES: Array<{ id: ResearchType; label: string }> = [
  { id: "questionnaire", label: "Questionário" },
  { id: "interview", label: "Entrevista" },
  { id: "usability_test", label: "Teste de usabilidade" },
  { id: "validation", label: "Validação" },
  { id: "field_research", label: "Pesquisa de campo" },
];

const RESEARCH_MODES: Array<{ id: ResearchParticipationMode; label: string }> = [
  { id: "internal", label: "Criar na CONG" },
  { id: "external", label: "Link externo" },
];

const SURVEY_TYPES: Array<{ id: CommunitySurveyQuestionType; label: string }> = [
  { id: "short_text", label: "Resposta curta" },
  { id: "long_text", label: "Resposta longa" },
  { id: "single_choice", label: "Escolha única" },
  { id: "multiple_choice", label: "Múltipla escolha" },
  { id: "scale", label: "Escala" },
];

const UPDATE_ENTITY_TYPES: Array<{ id: UpdateEntityType; label: string }> = [
  { id: "project", label: "Projeto" },
  { id: "module", label: "Módulo" },
  { id: "organization", label: "Organização" },
  { id: "other", label: "Outro" },
];

const RESOURCE_TYPES: Array<{ id: ResourceType; label: string }> = [
  { id: "template", label: "Template" },
  { id: "guide", label: "Guia" },
  { id: "document", label: "Documento" },
  { id: "toolkit", label: "Kit de ferramentas" },
  { id: "code", label: "Código" },
  { id: "link", label: "Link / referência" },
  { id: "other", label: "Outro recurso" },
];

function listFromText(value: string, maxItems = 12): string[] {
  return value
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item, index, values) => values.indexOf(item) === index)
    .slice(0, maxItems);
}

function buildAutomaticSummary(content: string, title: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  const source = normalized || title.trim();
  if (source.length <= 240) return source;
  return `${source.slice(0, 237).trimEnd()}...`;
}

function normalizeRole(value: string): CommunityTargetRole {
  const lower = value.toLowerCase();
  if (lower === "ngo") return "organization";
  if (lower === "company") return "supporter";
  if (
    lower === "organization" ||
    lower === "developer" ||
    lower === "designer" ||
    lower === "translator" ||
    lower === "volunteer" ||
    lower === "supporter"
  ) {
    return lower;
  }
  return "all";
}

function roleLabel(value: string) {
  const labels: Record<string, string> = {
    all: "toda a comunidade",
    organization: "ONGs",
    ngo: "ONGs",
    developer: "desenvolvedores",
    designer: "designers",
    translator: "tradutores",
    volunteer: "voluntários",
    supporter: "apoiadores",
    company: "apoiadores",
  };
  return labels[value.toLowerCase()] || value;
}

// Cria uma pergunta inicial para pesquisas.
function newSurveyQuestion(
  type: CommunitySurveyQuestionType = "short_text",
): CommunitySurveyQuestionDraft {
  const choice = type === "single_choice" || type === "multiple_choice";
  return {
    clientId: `mobile-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    prompt: "",
    required: true,
    options: choice ? ["Opção 1", "Opção 2"] : [],
    scaleMin: type === "scale" ? 1 : undefined,
    scaleMax: type === "scale" ? 5 : undefined,
  };
}

function ChoiceChips({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label?: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.choiceBlock}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipScroller}
      >
        {options.map((option) => {
          const active = value === option.id;
          return (
            <Pressable
              key={option.id}
              disabled={disabled}
              onPress={() => onChange(option.id)}
              style={[styles.choiceChip, active && styles.choiceChipActive, disabled && styles.choiceChipDisabled]}
            >
              {option.icon ? (
                <MaterialIcons
                  name={option.icon}
                  size={16}
                  color={active ? Colors.primary700 : Colors.slate500}
                />
              ) : null}
              <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  optional = false,
  multiline = false,
  numeric = false,
  inputRef,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  optional?: boolean;
  multiline?: boolean;
  numeric?: boolean;
  inputRef?: React.Ref<TextInputInstance>;
}) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>
        {label} {optional ? <Text style={styles.fieldOptional}>(opcional)</Text> : null}
      </Text>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.slate400}
        multiline={multiline}
        keyboardType={numeric ? "numeric" : "default"}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.textarea]}
      />
    </View>
  );
}

function ToggleRow({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.toggleRow}>
      <View style={[styles.toggleBox, active && styles.toggleBoxActive]}>
        {active ? <MaterialIcons name="check" size={16} color={Colors.white} /> : null}
      </View>
      <Text style={styles.toggleLabel}>{label}</Text>
    </Pressable>
  );
}

function recordString(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "string" ? String(record[key]) : "";
}

function recordList(record: Record<string, unknown>, key: string) {
  return Array.isArray(record[key])
    ? (record[key] as unknown[]).filter((item): item is string => typeof item === "string").join(", ")
    : "";
}

const TARGET_ROLE_OPTIONS: Array<{ id: CommunityTargetRole; label: string }> = [
  { id: "all", label: "Toda a comunidade" },
  { id: "organization", label: "ONGs" },
  { id: "developer", label: "Desenvolvedores" },
  { id: "designer", label: "Designers" },
  { id: "translator", label: "Tradutores" },
  { id: "volunteer", label: "Voluntários" },
  { id: "supporter", label: "Apoiadores" },
];

const COLLABORATION_ROLE_LABELS: Record<string, string> = {
  developer: "Desenvolvedor",
  designer: "Designer",
  translator: "Tradução e acessibilidade",
  volunteer: "Voluntário",
};

// Formulário para criar ou editar publicações.
export default function CommunityPostComposer({
  audienceRole = "all",
  initialKind,
  initialPost = null,
  defaultOpen = false,
  onCreated,
  onUpdated,
  onClose,
}: Props) {
  const { account } = useSession();
  const editing = Boolean(initialPost);
  const requestData = initialPost?.subtype.request?.data ?? {};
  const research = initialPost?.subtype.research;
  const update = initialPost?.subtype.update;
  const resource = initialPost?.subtype.resource;
  const initialPostKind = POST_TYPES.some((item) => item.id === initialPost?.postType)
    ? (initialPost?.postType as CommunityCreatePostType)
    : initialKind ?? "general";

  const [open, setOpen] = useState(defaultOpen || editing);
  const [kind, setKind] = useState<CommunityCreatePostType>(initialPostKind);
  const [area, setArea] = useState<CommunityArea>(
    (initialPost?.area as CommunityArea | undefined) ?? "ongs",
  );
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const titleInputRef = useRef<TextInputInstance>(null);
  const contentInputRef = useRef<TextInputInstance>(null);
  const [posting, setPosting] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(editing);
  const [identity, setIdentity] = useState(
    initialPost?.author.organizationId
      ? `organization:${initialPost.author.organizationId}`
      : initialPost?.author.collaborationProfileId
        ? `profile:${initialPost.author.collaborationProfileId}`
        : "personal",
  );
  const [targetRoles, setTargetRoles] = useState<CommunityTargetRole[]>(() => {
    const values = (initialPost?.targetRoles ?? [])
      .map(normalizeRole)
      .filter((value, index, all) => all.indexOf(value) === index);
    if (values.length) return values;
    const role = normalizeRole(audienceRole);
    return role === "all" ? ["all"] : [role];
  });
  const [media, setMedia] = useState<CommunityMedia[]>(initialPost?.media ?? []);
  const [pendingMediaIds, setPendingMediaIds] = useState<Set<string>>(new Set());
  const [linkPreview, setLinkPreview] = useState<CommunityLinkPreview | null>(initialPost?.linkPreview ?? null);
  const [mentions, setMentions] = useState<CommunityMention[]>(initialPost?.mentions ?? []);
  const [collaborationProfiles, setCollaborationProfiles] = useState<CollaborationProfile[]>([]);
  const [publishingOrganizations, setPublishingOrganizations] = useState<Array<{ id: string; name: string }>>([]);
  const [identitiesLoading, setIdentitiesLoading] = useState(false);

  const [generalType, setGeneralType] = useState<"comment" | "idea" | "experience">(
    (initialPost?.subtype.general?.generalType as "comment" | "idea" | "experience" | undefined) ?? "comment",
  );
  const [generalTags, setGeneralTags] = useState((initialPost?.subtype.general?.tags ?? []).join(", "));
  const [questionTopic, setQuestionTopic] = useState(initialPost?.subtype.question?.topic ?? "");

  const [requestType, setRequestType] = useState<RequestType>(
    (initialPost?.subtype.request?.requestType as RequestType | undefined) ?? "module",
  );
  const [engagementMode, setEngagementMode] = useState<EngagementMode>(
    (initialPost?.subtype.request?.engagementMode as EngagementMode | undefined) ?? "flexible",
  );
  const [deadline, setDeadline] = useState(isoDateToBrazilian(initialPost?.subtype.request?.deadline ?? research?.deadline ?? ""));
  const [peopleNeeded, setPeopleNeeded] = useState(
    initialPost?.subtype.request?.peopleNeeded ? String(initialPost.subtype.request.peopleNeeded) : "",
  );
  const [skills, setSkills] = useState((initialPost?.subtype.request?.skills ?? []).join(", "));
  const [moduleProblem, setModuleProblem] = useState(recordString(requestData, "problem"));
  const [moduleUsers, setModuleUsers] = useState(recordString(requestData, "users"));
  const [moduleFeatures, setModuleFeatures] = useState(recordList(requestData, "essentialFeatures"));
  const [moduleCurrentProcess, setModuleCurrentProcess] = useState(recordString(requestData, "currentProcess"));
  const [developmentScope, setDevelopmentScope] = useState(recordString(requestData, "scope"));
  const [developmentStack, setDevelopmentStack] = useState(recordList(requestData, "stack"));
  const [repositoryUrl, setRepositoryUrl] = useState(recordString(requestData, "repositoryUrl"));
  const [designNeed, setDesignNeed] = useState(recordString(requestData, "designNeed"));
  const [designDeliverables, setDesignDeliverables] = useState(recordList(requestData, "deliverables"));
  const [existingMaterialUrl, setExistingMaterialUrl] = useState(recordString(requestData, "existingMaterialUrl"));
  const [marketingObjective, setMarketingObjective] = useState(recordString(requestData, "objective"));
  const [marketingChannels, setMarketingChannels] = useState(recordList(requestData, "channels"));
  const [marketingAudience, setMarketingAudience] = useState(recordString(requestData, "audience"));
  const [sourceLanguage, setSourceLanguage] = useState(recordString(requestData, "sourceLanguage") || "Português");
  const [targetLanguages, setTargetLanguages] = useState(recordList(requestData, "targetLanguages"));
  const [translationContentType, setTranslationContentType] = useState(recordString(requestData, "contentType"));
  const [translationVolume, setTranslationVolume] = useState(recordString(requestData, "approximateVolume"));
  const [documentationType, setDocumentationType] = useState(recordString(requestData, "documentationType"));
  const [documentationAudience, setDocumentationAudience] = useState(recordString(requestData, "audience"));
  const [researchSupportGoal, setResearchSupportGoal] = useState(recordString(requestData, "researchGoal"));
  const [researchSupportMethod, setResearchSupportMethod] = useState(recordString(requestData, "method"));
  const [researchSupportAudience, setResearchSupportAudience] = useState(recordString(requestData, "targetAudience"));
  const [volunteeringActivity, setVolunteeringActivity] = useState(recordString(requestData, "activity"));
  const [volunteeringLocation, setVolunteeringLocation] = useState(recordString(requestData, "location"));
  const [volunteeringSchedule, setVolunteeringSchedule] = useState(recordString(requestData, "schedule"));
  const [otherRequestContext, setOtherRequestContext] = useState(recordString(requestData, "context"));

  const [researchType, setResearchType] = useState<ResearchType>(
    (research?.researchType as ResearchType | undefined) ?? "questionnaire",
  );
  const [researchMode, setResearchMode] = useState<ResearchParticipationMode>(
    (research?.participationMode as ResearchParticipationMode | undefined) ?? "external",
  );
  const [researchAnonymous, setResearchAnonymous] = useState(research?.survey?.anonymous ?? true);
  const [researchEstimatedMinutes, setResearchEstimatedMinutes] = useState(
    research?.estimatedMinutes ? String(research.estimatedMinutes) : "",
  );
  const [researchResponseUrl, setResearchResponseUrl] = useState(research?.responseUrl ?? "");
  const [researchCriteria, setResearchCriteria] = useState(research?.criteria ?? "");
  const [surveyQuestions, setSurveyQuestions] = useState<CommunitySurveyQuestionDraft[]>(
    research?.survey?.questions?.length ? research.survey.questions : [],
  );

  const [entityType, setEntityType] = useState<UpdateEntityType>(
    (update?.entityType as UpdateEntityType | undefined) ?? "project",
  );
  const [entityLabel, setEntityLabel] = useState(update?.entityLabel ?? "");
  const [updateVersion, setUpdateVersion] = useState(update?.version ?? "");
  const [updateProgress, setUpdateProgress] = useState(
    typeof update?.progress === "number" ? String(update.progress) : "",
  );
  const [updateReferenceUrl, setUpdateReferenceUrl] = useState(update?.referenceUrl ?? "");
  const [updateMilestones, setUpdateMilestones] = useState((update?.milestones ?? []).join(", "));
  const [updateTotalMilestones, setUpdateTotalMilestones] = useState(String(update?.milestones?.length ?? 0));
  const [updateCompletedMilestones, setUpdateCompletedMilestones] = useState(String(update?.completedMilestones ?? 0));

  const [resourceType, setResourceType] = useState<ResourceType>(
    (resource?.resourceType as ResourceType | undefined) ?? "template",
  );
  const [resourceUrl, setResourceUrl] = useState(resource?.resourceUrl ?? "");
  const [resourceVersion, setResourceVersion] = useState(resource?.version ?? "");
  const [resourceLicense, setResourceLicense] = useState(resource?.license ?? "");
  const [resourceTags, setResourceTags] = useState((resource?.tags ?? []).join(", "));

  const [announcementPriority, setAnnouncementPriority] = useState<"normal" | "important">(
    initialPost?.subtype.announcement?.priority === "important" ? "important" : "normal",
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setIdentitiesLoading(true);
    Promise.all([listCollaborationProfiles().catch(() => []), getCommunityPublishingOrganizations().catch(() => [])])
      .then(([profiles, organizations]) => {
        if (cancelled) return;
        setCollaborationProfiles(profiles.filter((profile) => profile.isActive));
        setPublishingOrganizations(organizations);
      })
      .finally(() => {
        if (!cancelled) setIdentitiesLoading(false);
      });
    return () => { cancelled = true; };
  }, [open]);

  const selectedKind = useMemo(
    () => POST_TYPES.find((item) => item.id === kind) ?? POST_TYPES[0],
    [kind],
  );

  const selectedRequest = useMemo(
    () => REQUEST_TYPES.find((item) => item.id === requestType) ?? REQUEST_TYPES[0],
    [requestType],
  );

  function toggleTargetRole(role: CommunityTargetRole) {
    setTargetRoles((current) => {
      if (role === "all") return ["all"];
      const withoutAll = current.filter((item) => item !== "all");
      const next = withoutAll.includes(role)
        ? withoutAll.filter((item) => item !== role)
        : [...withoutAll, role];
      return next.length ? next : ["all"];
    });
  }

  // Troca o tipo da publicação.
  function selectKind(nextKind: CommunityCreatePostType) {
    if (editing) return;
    setKind(nextKind);
    setError(null);
    if (nextKind === "request") {
      setArea(selectedRequest.area);
      if (targetRoles.includes("all")) setTargetRoles([selectedRequest.defaultRole]);
    } else if (nextKind === "research") {
      setArea("pesquisa");
      if (targetRoles.includes("all")) setTargetRoles(["organization"]);
    }
    else if (nextKind === "update") setArea("desenvolvimento");
    else if (nextKind === "resource") setArea("documentacao");
    else setArea("ongs");
  }

  function selectRequestType(nextType: RequestType) {
    const option = REQUEST_TYPES.find((item) => item.id === nextType);
    setRequestType(nextType);
    if (option) {
      setArea(option.area);
      if (targetRoles.includes("all")) setTargetRoles([option.defaultRole]);
    }
  }

  // Atualiza as perguntas e alternativas da pesquisa.
  function updateSurveyQuestion(
    clientId: string,
    changes: Partial<CommunitySurveyQuestionDraft>,
  ) {
    setSurveyQuestions((current) =>
      current.map((question) =>
        question.clientId === clientId ? { ...question, ...changes } : question,
      ),
    );
  }

  function changeSurveyQuestionType(
    clientId: string,
    type: CommunitySurveyQuestionType,
  ) {
    const choice = type === "single_choice" || type === "multiple_choice";
    updateSurveyQuestion(clientId, {
      type,
      options: choice ? ["Opção 1", "Opção 2"] : [],
      scaleMin: type === "scale" ? 1 : undefined,
      scaleMax: type === "scale" ? 5 : undefined,
    });
  }

  function addSurveyQuestion() {
    if (surveyQuestions.length >= 30) return;
    setSurveyQuestions((current) => [...current, newSurveyQuestion()]);
  }

  function removeSurveyQuestion(clientId: string) {
    setSurveyQuestions((current) =>
      current.filter((question) => question.clientId !== clientId),
    );
  }

  function buildMilestones() {
    const labels = listFromText(updateMilestones).slice(0, 12);
    const parsedTotal = Number(updateTotalMilestones || 0);
    const total = Number.isFinite(parsedTotal)
      ? Math.max(0, Math.min(12, Math.floor(parsedTotal)))
      : 0;
    const desiredTotal = Math.max(labels.length, total);
    const result = [...labels];
    while (result.length < desiredTotal) {
      result.push(`Etapa ${result.length + 1}`);
    }
    return result.slice(0, 12);
  }

  // Monta os campos específicos de uma solicitação.
  function buildRequestDetails(): RequestDetails {
    const parsedPeople = peopleNeeded ? Number(peopleNeeded) : null;
    const common = {
      deadline: brazilianDateToIsoDate(deadline),
      engagementMode,
      peopleNeeded:
        parsedPeople && Number.isFinite(parsedPeople)
          ? Math.max(1, Math.min(50, Math.floor(parsedPeople)))
          : null,
      skills: listFromText(skills),
    };

    switch (requestType) {
      case "module":
        return {
          requestType,
          ...common,
          problem: moduleProblem.trim(),
          users: moduleUsers.trim(),
          essentialFeatures: listFromText(moduleFeatures),
          currentProcess: moduleCurrentProcess.trim(),
        };
      case "development":
        return {
          requestType,
          ...common,
          scope: developmentScope.trim(),
          stack: listFromText(developmentStack),
          repositoryUrl: repositoryUrl.trim() || null,
        };
      case "design":
        return {
          requestType,
          ...common,
          designNeed: designNeed.trim(),
          deliverables: listFromText(designDeliverables, 10),
          existingMaterialUrl: existingMaterialUrl.trim() || null,
        };
      case "marketing":
        return {
          requestType,
          ...common,
          objective: marketingObjective.trim(),
          channels: listFromText(marketingChannels, 10),
          audience: marketingAudience.trim(),
        };
      case "translation":
        return {
          requestType,
          ...common,
          sourceLanguage: sourceLanguage.trim(),
          targetLanguages: listFromText(targetLanguages, 8),
          contentType: translationContentType.trim(),
          approximateVolume: translationVolume.trim(),
        };
      case "documentation":
        return {
          requestType,
          ...common,
          documentationType: documentationType.trim(),
          audience: documentationAudience.trim(),
          existingMaterialUrl: existingMaterialUrl.trim() || null,
        };
      case "research_support":
        return {
          requestType,
          ...common,
          researchGoal: researchSupportGoal.trim(),
          method: researchSupportMethod.trim(),
          targetAudience: researchSupportAudience.trim(),
        };
      case "volunteering":
        return {
          requestType,
          ...common,
          activity: volunteeringActivity.trim(),
          location: volunteeringLocation.trim(),
          schedule: volunteeringSchedule.trim(),
        };
      case "other":
        return {
          requestType,
          ...common,
          context: otherRequestContext.trim(),
        };
    }
  }

  // Confere os dados exigidos antes da publicação.
  function validate(): string | null {
    if (!title.trim()) return "Escreva um título para a publicação.";
    if (!content.trim()) return "Adicione o conteúdo da publicação.";

    if (kind === "question" && !questionTopic.trim()) {
      return "Informe o assunto da pergunta.";
    }

    if (kind === "request") {
      if (deadline.trim() && !brazilianDateToIsoDate(deadline)) {
        return "Use o prazo no formato DD/MM/AAAA.";
      }
      if (peopleNeeded) {
        const value = Number(peopleNeeded);
        if (!Number.isInteger(value) || value < 1 || value > 50) {
          return "A quantidade de pessoas deve ficar entre 1 e 50.";
        }
      }
      switch (requestType) {
        case "module":
          if (
            !moduleProblem.trim() ||
            !moduleUsers.trim() ||
            listFromText(moduleFeatures).length === 0
          ) {
            return "Informe o problema, quem usa a solução e pelo menos uma funcionalidade essencial.";
          }
          break;
        case "development":
          if (!developmentScope.trim()) return "Explique o escopo técnico da solicitação.";
          break;
        case "design":
          if (!designNeed.trim() || listFromText(designDeliverables).length === 0) {
            return "Informe a necessidade de design e pelo menos uma entrega.";
          }
          break;
        case "marketing":
          if (!marketingObjective.trim() || listFromText(marketingChannels).length === 0) {
            return "Informe o objetivo e pelo menos um canal.";
          }
          break;
        case "translation":
          if (
            !sourceLanguage.trim() ||
            listFromText(targetLanguages).length === 0 ||
            !translationContentType.trim() ||
            !translationVolume.trim()
          ) {
            return "Informe origem, destino, tipo e volume da tradução.";
          }
          break;
        case "documentation":
          if (!documentationType.trim() || !documentationAudience.trim()) {
            return "Informe o tipo de documentação e o público.";
          }
          break;
        case "research_support":
          if (!researchSupportGoal.trim()) return "Informe o objetivo da pesquisa.";
          break;
        case "volunteering":
          if (!volunteeringActivity.trim()) return "Descreva a atividade voluntária.";
          break;
        case "other":
          if (!otherRequestContext.trim()) return "Explique a necessidade.";
          break;
      }
    }

    if (kind === "research") {
      if (deadline.trim() && !brazilianDateToIsoDate(deadline)) {
        return "Use o prazo no formato DD/MM/AAAA.";
      }
      if (!researchCriteria.trim()) return "Explique quem pode participar da pesquisa.";
      if (researchEstimatedMinutes) {
        const minutes = Number(researchEstimatedMinutes);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
          return "O tempo estimado deve ficar entre 1 e 240 minutos.";
        }
      }
      if (researchMode === "external" && !researchResponseUrl.trim()) {
        return "Informe o link externo da pesquisa.";
      }
      if (researchMode === "internal") {
        if (surveyQuestions.length === 0) return "Adicione pelo menos uma pergunta à pesquisa.";
        for (const question of surveyQuestions) {
          if (!question.prompt.trim()) return "Todas as perguntas precisam de um enunciado.";
          if (
            (question.type === "single_choice" ||
              question.type === "multiple_choice") &&
            question.options.filter((option) => option.trim()).length < 2
          ) {
            return "Perguntas de escolha precisam de pelo menos duas opções.";
          }
          if (
            question.type === "scale" &&
            (question.scaleMin ?? 1) >= (question.scaleMax ?? 5)
          ) {
            return "O início da escala precisa ser menor que o fim.";
          }
        }
      }
    }

    if (kind === "update") {
      if (!entityLabel.trim()) {
        return "Informe o projeto, módulo, organização ou iniciativa atualizada.";
      }
      if (updateProgress) {
        const progress = Number(updateProgress);
        if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
          return "O progresso deve ficar entre 0 e 100.";
        }
      }
      const milestones = buildMilestones();
      const completed = Number(updateCompletedMilestones || 0);
      if (!Number.isInteger(completed) || completed < 0 || completed > milestones.length) {
        return "As etapas concluídas não podem ser maiores que a quantidade total de etapas.";
      }
    }

    return null;
  }

  function reset() {
    setKind("general");
    setArea("ongs");
    setTitle("");
    setContent("");
    setGeneralType("comment");
    setGeneralTags("");
    setQuestionTopic("");
    setRequestType("module");
    setEngagementMode("flexible");
    setDeadline("");
    setPeopleNeeded("");
    setSkills("");
    setModuleProblem("");
    setModuleUsers("");
    setModuleFeatures("");
    setModuleCurrentProcess("");
    setDevelopmentScope("");
    setDevelopmentStack("");
    setRepositoryUrl("");
    setDesignNeed("");
    setDesignDeliverables("");
    setExistingMaterialUrl("");
    setMarketingObjective("");
    setMarketingChannels("");
    setMarketingAudience("");
    setSourceLanguage("");
    setTargetLanguages("");
    setTranslationContentType("");
    setTranslationVolume("");
    setDocumentationType("");
    setDocumentationAudience("");
    setResearchSupportGoal("");
    setResearchSupportMethod("");
    setResearchSupportAudience("");
    setVolunteeringActivity("");
    setVolunteeringLocation("");
    setVolunteeringSchedule("");
    setOtherRequestContext("");
    setResearchType("questionnaire");
    setResearchMode("external");
    setResearchAnonymous(true);
    setResearchEstimatedMinutes("");
    setResearchResponseUrl("");
    setResearchCriteria("");
    setSurveyQuestions([]);
    setEntityType("project");
    setEntityLabel("");
    setUpdateVersion("");
    setUpdateProgress("");
    setUpdateReferenceUrl("");
    setUpdateMilestones("");
    setUpdateTotalMilestones("");
    setUpdateCompletedMilestones("");
    setResourceType("template");
    setResourceUrl("");
    setResourceVersion("");
    setResourceLicense("");
    setResourceTags("");
    setAnnouncementPriority("normal");
    setMedia([]);
    setPendingMediaIds(new Set());
    setLinkPreview(null);
    setMentions([]);
    setIdentity("personal");
    setTargetRoles(["all"]);
    setAdvancedOpen(false);
    setError(null);
  }

  // Cria ou atualiza a publicação pela API.
  async function publish() {
    if (posting || mediaBusy) return;
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      if (!title.trim()) {
        titleInputRef.current?.focus();
      } else if (!content.trim()) {
        contentInputRef.current?.focus();
      }
      return;
    }

    const summary = buildAutomaticSummary(content, title);
    let authorCollaborationProfileId: string | null = null;
    let authorOrganizationId: string | null = null;
    if (identity.startsWith("profile:")) authorCollaborationProfileId = identity.slice("profile:".length);
    if (identity.startsWith("organization:")) authorOrganizationId = identity.slice("organization:".length);
    const common = {
      mediaIds: media.map((item) => item.id),
      linkPreviewId: linkPreview?.id ?? null,
      mentions: mentions
        .filter((mention) => content.toLocaleLowerCase("pt-BR").includes(mention.token.toLocaleLowerCase("pt-BR")))
        .map(({ entityType, entityId }) => ({ entityType, entityId })),
      area,
      title: title.trim(),
      summary,
      content: content.trim(),
      targetRoles,
      authorCollaborationProfileId,
      authorOrganizationId,
    };
    let inputParameters: CreateCommunityPostInput;

    switch (kind) {
      case "general":
        inputParameters = {
          ...common,
          kind,
          details: {
            generalType,
            tags: listFromText(generalTags),
          },
        } as const;
        break;
      case "question":
        inputParameters = {
          ...common,
          kind,
          details: { topic: questionTopic.trim() },
        } as const;
        break;
      case "request":
        inputParameters = {
          ...common,
          kind,
          details: buildRequestDetails(),
        } as const;
        break;
      case "research":
        inputParameters = {
          ...common,
          kind,
          details: {
            researchType,
            participationMode: researchMode,
            phase: "collecting" as const,
            estimatedMinutes: researchEstimatedMinutes
              ? Number(researchEstimatedMinutes)
              : null,
            deadline: brazilianDateToIsoDate(deadline),
            responseUrl: researchMode === "external" ? researchResponseUrl.trim() || null : null,
            criteria: researchCriteria.trim(),
            survey:
              researchMode === "internal"
                ? {
                  anonymous: researchAnonymous,
                  questions: surveyQuestions.map((question) => ({
                    ...question,
                    prompt: question.prompt.trim(),
                    options: question.options.map((item) => item.trim()).filter(Boolean),
                  })),
                }
                : null,
          },
        } as const;
        break;
      case "update": {
        const milestones = buildMilestones();
        inputParameters = {
          ...common,
          kind,
          details: {
            entityType,
            entityLabel: entityLabel.trim(),
            version: updateVersion.trim(),
            progress: updateProgress ? Number(updateProgress) : null,
            referenceUrl: updateReferenceUrl.trim() || null,
            milestones,
            completedMilestones: Number(updateCompletedMilestones || 0),
          },
        } as const;
        break;
      }
      case "resource":
        inputParameters = {
          ...common,
          kind,
          details: {
            resourceType,
            resourceUrl: resourceUrl.trim() || null,
            version: resourceVersion.trim(),
            license: resourceLicense.trim(),
            tags: listFromText(resourceTags),
          },
        } as const;
        break;
      case "announcement":
        inputParameters = {
          ...common,
          kind,
          details: { priority: announcementPriority },
        } as const;
        break;
    }

    setPosting(true);
    setError(null);
    try {
      if (initialPost) {
        const updated = await updateCommunityPostApi(initialPost.id, inputParameters);
        setPendingMediaIds(new Set());
        onUpdated?.(updated);
        setOpen(false);
        onClose?.();
      } else {
        const created = await createCommunityPostApi(inputParameters);
        setPendingMediaIds(new Set());
        onCreated?.(created);
        reset();
        setOpen(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível publicar agora.");
    } finally {
      setPosting(false);
    }
  }

  async function closeComposer() {
    const pending = [...pendingMediaIds];
    if (pending.length) {
      await Promise.all(pending.map((id) => deleteCommunityMediaApi(id).catch(() => undefined)));
      setPendingMediaIds(new Set());
    }
    setOpen(false);
    setError(null);
    onClose?.();
  }

  // Campos que mudam conforme o tipo de solicitação.
  function renderRequestSpecificFields() {
    switch (requestType) {
      case "module":
        return (
          <>
            <Field label="Problema que o módulo precisa resolver" value={moduleProblem} onChangeText={setModuleProblem} multiline />
            <Field label="Quem vai usar?" value={moduleUsers} onChangeText={setModuleUsers} />
            <Field label="Funcionalidades essenciais" value={moduleFeatures} onChangeText={setModuleFeatures} placeholder="Separe por vírgulas" />
            <Field label="Como isso é feito hoje?" value={moduleCurrentProcess} onChangeText={setModuleCurrentProcess} optional multiline />
          </>
        );
      case "development":
        return (
          <>
            <Field label="Escopo técnico" value={developmentScope} onChangeText={setDevelopmentScope} multiline />
            <Field label="Stack" value={developmentStack} onChangeText={setDevelopmentStack} optional placeholder="React, Node.js, PostgreSQL..." />
            <Field label="Repositório" value={repositoryUrl} onChangeText={setRepositoryUrl} optional placeholder="https://" />
          </>
        );
      case "design":
        return (
          <>
            <Field label="O que precisa ser desenhado ou revisado?" value={designNeed} onChangeText={setDesignNeed} multiline />
            <Field label="Entregas esperadas" value={designDeliverables} onChangeText={setDesignDeliverables} placeholder="Tela, fluxo, protótipo..." />
            <Field label="Material existente" value={existingMaterialUrl} onChangeText={setExistingMaterialUrl} optional placeholder="https://" />
          </>
        );
      case "marketing":
        return (
          <>
            <Field label="Objetivo" value={marketingObjective} onChangeText={setMarketingObjective} multiline />
            <Field label="Canais" value={marketingChannels} onChangeText={setMarketingChannels} placeholder="Instagram, e-mail..." />
            <Field label="Público" value={marketingAudience} onChangeText={setMarketingAudience} optional />
          </>
        );
      case "translation":
        return (
          <>
            <Field label="Idioma de origem" value={sourceLanguage} onChangeText={setSourceLanguage} />
            <Field label="Traduzir para" value={targetLanguages} onChangeText={setTargetLanguages} placeholder="Inglês, espanhol..." />
            <Field label="Tipo de conteúdo" value={translationContentType} onChangeText={setTranslationContentType} />
            <Field label="Volume aproximado" value={translationVolume} onChangeText={setTranslationVolume} />
          </>
        );
      case "documentation":
        return (
          <>
            <Field label="Tipo de documentação" value={documentationType} onChangeText={setDocumentationType} />
            <Field label="Público" value={documentationAudience} onChangeText={setDocumentationAudience} />
            <Field label="Material existente" value={existingMaterialUrl} onChangeText={setExistingMaterialUrl} optional placeholder="https://" />
          </>
        );
      case "research_support":
        return (
          <>
            <Field label="Objetivo da pesquisa" value={researchSupportGoal} onChangeText={setResearchSupportGoal} multiline />
            <Field label="Método" value={researchSupportMethod} onChangeText={setResearchSupportMethod} optional />
            <Field label="Público-alvo" value={researchSupportAudience} onChangeText={setResearchSupportAudience} optional />
          </>
        );
      case "volunteering":
        return (
          <>
            <Field label="Atividade" value={volunteeringActivity} onChangeText={setVolunteeringActivity} multiline />
            <Field label="Local" value={volunteeringLocation} onChangeText={setVolunteeringLocation} optional />
            <Field label="Horário / frequência" value={volunteeringSchedule} onChangeText={setVolunteeringSchedule} optional />
          </>
        );
      case "other":
        return <Field label="Explique a necessidade" value={otherRequestContext} onChangeText={setOtherRequestContext} multiline />;
    }
  }

  return (
    <>
      {!editing ? (
        <View style={styles.createCard}>
          <View style={styles.createCardIcon}>
            <MaterialIcons name="edit" size={21} color={Colors.secondary600} />
          </View>
          <Pressable style={styles.createCardBody} onPress={() => setOpen((value) => !value)}>
            <Text style={styles.createCardTitle}>Compartilhe algo com a comunidade</Text>
            <Text style={styles.createCardText}>
              Publicação, pergunta, solicitação, pesquisa, atualização, recurso ou comunicado.
            </Text>
          </Pressable>
          <Pressable style={styles.createCardButton} onPress={() => setOpen((value) => !value)}>
            <MaterialIcons name={open ? "close" : "add"} size={20} color={Colors.navy900} />
          </Pressable>
        </View>
      ) : null}

      {open ? (
        <View style={styles.composer}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.eyebrow}>NOVA PUBLICAÇÃO</Text>
              <Text style={styles.title}>{editing ? "Editar publicação" : "Criar publicação"}</Text>
              <Text style={styles.helper}>{selectedKind.helper}</Text>
            </View>
            <Pressable onPress={() => void closeComposer()} style={styles.closeButton}>
              <MaterialIcons name="close" size={20} color={Colors.ink} />
            </Pressable>
          </View>

          <ChoiceChips
            label="Tipo de publicação"
            value={kind}
            options={POST_TYPES}
            onChange={(value) => selectKind(value as CommunityCreatePostType)}
            disabled={editing}
          />


          <Field
            label={
              kind === "question"
                ? "Pergunta"
                : kind === "request"
                  ? "Título da solicitação"
                  : kind === "research"
                    ? "Título da pesquisa"
                    : "Título"
            }
            value={title}
            onChangeText={setTitle}
            inputRef={titleInputRef}
            placeholder={
              kind === "question"
                ? "O que você quer perguntar?"
                : "Dê um título claro para a publicação"
            }
          />

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Conteúdo</Text>
            <CommunityMentionInput
              inputRef={contentInputRef}
              value={content}
              mentions={mentions}
              disabled={posting}
              onChange={setContent}
              onMentionsChange={setMentions}
            />
          </View>

          <CommunityMediaEditor
            media={media}
            link={linkPreview}
            pendingMediaIds={pendingMediaIds}
            disabled={posting}
            text={content}
            onMedia={setMedia}
            onLink={setLinkPreview}
            onPendingMediaIds={setPendingMediaIds}
            onBusy={setMediaBusy}
          />

          {kind === "general" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes da publicação</Text>
              <ChoiceChips
                label="Formato"
                value={generalType}
                options={GENERAL_TYPES}
                onChange={(value) =>
                  setGeneralType(value as "comment" | "idea" | "experience")
                }
              />
              <Field
                label="Tags"
                value={generalTags}
                onChangeText={setGeneralTags}
                optional
                placeholder="impacto, voluntariado, tecnologia..."
              />
            </View>
          ) : null}

          {kind === "question" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes da pergunta</Text>
              <Field
                label="Assunto"
                value={questionTopic}
                onChangeText={setQuestionTopic}
                placeholder="Ex.: gestão de voluntários"
              />
            </View>
          ) : null}

          {kind === "request" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes da solicitação</Text>
              <ChoiceChips
                label="Tipo de ajuda"
                value={requestType}
                options={REQUEST_TYPES}
                onChange={(value) => selectRequestType(value as RequestType)}
              />
              <ChoiceChips
                label="Como pode acontecer"
                value={engagementMode}
                options={ENGAGEMENT_MODES}
                onChange={(value) => setEngagementMode(value as EngagementMode)}
              />
              <Field
                label="Prazo"
                value={deadline}
                onChangeText={(value) => setDeadline(maskBrazilianDate(value))}
                optional
                placeholder="DD/MM/AAAA"
              />
              <Field
                label="Quantidade de pessoas"
                value={peopleNeeded}
                onChangeText={setPeopleNeeded}
                optional
                numeric
                placeholder="Ex.: 3"
              />
              <Field
                label="Habilidades úteis"
                value={skills}
                onChangeText={setSkills}
                optional
                placeholder="Separe por vírgulas"
              />
              {renderRequestSpecificFields()}
            </View>
          ) : null}

          {kind === "research" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes da pesquisa</Text>
              <ChoiceChips
                label="Como as pessoas vão responder?"
                value={researchMode}
                options={RESEARCH_MODES}
                onChange={(value) => {
                  const mode = value as ResearchParticipationMode;
                  setResearchMode(mode);
                  if (mode === "internal" && surveyQuestions.length === 0) {
                    setSurveyQuestions([newSurveyQuestion()]);
                  }
                }}
              />
              <ChoiceChips
                label="Formato"
                value={researchType}
                options={RESEARCH_TYPES}
                onChange={(value) => setResearchType(value as ResearchType)}
              />
              <Field
                label="Tempo estimado em minutos"
                value={researchEstimatedMinutes}
                onChangeText={setResearchEstimatedMinutes}
                optional
                numeric
              />
              <Field
                label="Prazo"
                value={deadline}
                onChangeText={(value) => setDeadline(maskBrazilianDate(value))}
                optional
                placeholder="DD/MM/AAAA"
              />
              <Field
                label="Quem pode participar?"
                value={researchCriteria}
                onChangeText={setResearchCriteria}
                placeholder="Descreva o perfil de quem você quer ouvir"
                multiline
              />

              {researchMode === "external" ? (
                <Field
                  label="Link de participação"
                  value={researchResponseUrl}
                  onChangeText={setResearchResponseUrl}
                  placeholder="https://"
                />
              ) : (
                <>
                  <ToggleRow
                    label={researchAnonymous ? "Respostas anônimas" : "Identificar participantes"}
                    active={researchAnonymous}
                    onPress={() => setResearchAnonymous((value) => !value)}
                  />

                  <View style={styles.surveyHeader}>
                    <View>
                      <Text style={styles.surveyTitle}>Formulário da pesquisa</Text>
                      <Text style={styles.surveyMeta}>
                        {surveyQuestions.length} pergunta{surveyQuestions.length === 1 ? "" : "s"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={addSurveyQuestion}
                      disabled={surveyQuestions.length >= 30}
                      style={styles.smallAction}
                    >
                      <MaterialIcons name="add" size={17} color={Colors.primary700} />
                      <Text style={styles.smallActionText}>Pergunta</Text>
                    </Pressable>
                  </View>

                  {surveyQuestions.map((question, index) => {
                    const choice =
                      question.type === "single_choice" ||
                      question.type === "multiple_choice";
                    return (
                      <View key={question.clientId} style={styles.questionCard}>
                        <View style={styles.questionHeader}>
                          <Text style={styles.questionNumber}>Pergunta {index + 1}</Text>
                          <Pressable onPress={() => removeSurveyQuestion(question.clientId)}>
                            <MaterialIcons name="delete-outline" size={20} color={Colors.danger} />
                          </Pressable>
                        </View>
                        <ChoiceChips
                          value={question.type}
                          options={SURVEY_TYPES}
                          onChange={(value) =>
                            changeSurveyQuestionType(
                              question.clientId,
                              value as CommunitySurveyQuestionType,
                            )
                          }
                        />
                        <Field
                          label="Enunciado"
                          value={question.prompt}
                          onChangeText={(value) =>
                            updateSurveyQuestion(question.clientId, { prompt: value })
                          }
                          placeholder="Digite a pergunta"
                        />
                        <ToggleRow
                          label="Pergunta obrigatória"
                          active={question.required}
                          onPress={() =>
                            updateSurveyQuestion(question.clientId, {
                              required: !question.required,
                            })
                          }
                        />
                        {choice ? (
                          <Field
                            label="Opções"
                            value={question.options.join(", ")}
                            onChangeText={(value) =>
                              updateSurveyQuestion(question.clientId, {
                                options: listFromText(value),
                              })
                            }
                            placeholder="Opção 1, Opção 2..."
                          />
                        ) : null}
                        {question.type === "scale" ? (
                          <View style={styles.twoColumns}>
                            <View style={styles.column}>
                              <Field
                                label="De"
                                value={String(question.scaleMin ?? 1)}
                                onChangeText={(value) =>
                                  updateSurveyQuestion(question.clientId, {
                                    scaleMin: Number(value || 1),
                                  })
                                }
                                numeric
                              />
                            </View>
                            <View style={styles.column}>
                              <Field
                                label="Até"
                                value={String(question.scaleMax ?? 5)}
                                onChangeText={(value) =>
                                  updateSurveyQuestion(question.clientId, {
                                    scaleMax: Number(value || 5),
                                  })
                                }
                                numeric
                              />
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}

                  {surveyQuestions.length === 0 ? (
                    <Pressable style={styles.emptySurvey} onPress={addSurveyQuestion}>
                      <MaterialIcons name="add-circle-outline" size={21} color={Colors.primary700} />
                      <Text style={styles.emptySurveyText}>Criar primeira pergunta</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          ) : null}

          {kind === "update" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes da atualização</Text>
              <ChoiceChips
                label="O que está sendo atualizado?"
                value={entityType}
                options={UPDATE_ENTITY_TYPES}
                onChange={(value) => setEntityType(value as UpdateEntityType)}
              />
              <Field label="Nome" value={entityLabel} onChangeText={setEntityLabel} />
              <Field label="Versão" value={updateVersion} onChangeText={setUpdateVersion} optional placeholder="v0.8.0" />
              <Field label="Progresso (%)" value={updateProgress} onChangeText={setUpdateProgress} optional numeric />
              <Field label="Link de referência" value={updateReferenceUrl} onChangeText={setUpdateReferenceUrl} optional placeholder="https://" />
              <Field label="Quantidade de etapas" value={updateTotalMilestones} onChangeText={setUpdateTotalMilestones} optional numeric />
              <Field label="Etapas concluídas" value={updateCompletedMilestones} onChangeText={setUpdateCompletedMilestones} optional numeric />
              <Field
                label="Nome das etapas"
                value={updateMilestones}
                onChangeText={setUpdateMilestones}
                optional
                placeholder="Planejamento, protótipo, testes..."
              />
            </View>
          ) : null}

          {kind === "resource" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes do recurso</Text>
              <ChoiceChips
                label="Tipo de recurso"
                value={resourceType}
                options={RESOURCE_TYPES}
                onChange={(value) => setResourceType(value as ResourceType)}
              />
              <Field label="Link do recurso" value={resourceUrl} onChangeText={setResourceUrl} optional placeholder="https://" />
              <Field label="Versão" value={resourceVersion} onChangeText={setResourceVersion} optional />
              <Field label="Licença" value={resourceLicense} onChangeText={setResourceLicense} optional placeholder="Ex.: MIT, CC BY 4.0" />
              <Field label="Tags" value={resourceTags} onChangeText={setResourceTags} optional placeholder="template, documentação..." />
            </View>
          ) : null}

          {kind === "announcement" ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Detalhes do comunicado</Text>
              <ChoiceChips
                label="Prioridade"
                value={announcementPriority}
                options={[
                  { id: "normal", label: "Normal" },
                  { id: "important", label: "Importante" },
                ]}
                onChange={(value) =>
                  setAnnouncementPriority(value as "normal" | "important")
                }
              />
              {announcementPriority === "important" ? (
                <View style={styles.infoBox}>
                  <MaterialIcons name="priority-high" size={18} color={Colors.warningStrong} />
                  <Text style={styles.infoBoxText}>
                    Use “Importante” apenas para informações que precisam de atenção rápida.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <Pressable
            onPress={() => setAdvancedOpen((value) => !value)}
            style={styles.advancedToggle}
          >
            <View style={styles.advancedToggleLeft}>
              <MaterialIcons name="tune" size={18} color={Colors.primary700} />
              <Text style={styles.advancedToggleText}>Autoria, área e público</Text>
            </View>
            <View style={styles.advancedToggleRight}>
              <Text style={styles.advancedToggleAction}>{advancedOpen ? "Ocultar" : "Ajustar"}</Text>
              <MaterialIcons name={advancedOpen ? "expand-less" : "expand-more"} size={20} color={Colors.primary700} />
            </View>
          </Pressable>

          {advancedOpen ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Publicar como</Text>
              <View style={styles.identityList}>
                <Pressable onPress={() => setIdentity("personal")} style={[styles.identityOption, identity === "personal" && styles.identityOptionActive]}>
                  <MaterialIcons name="person-outline" size={18} color={identity === "personal" ? Colors.primary700 : Colors.slate500} />
                  <View style={styles.flex}>
                    <Text style={styles.identityTitle}>{account?.displayName?.trim() || account?.name || "Perfil pessoal"}</Text>
                    <Text style={styles.identityMeta}>{account?.username ? `@${account.username}` : "Perfil pessoal"}</Text>
                  </View>
                  {identity === "personal" ? <MaterialIcons name="check-circle" size={20} color={Colors.primary700} /> : null}
                </Pressable>
                {collaborationProfiles.map((profile) => {
                  const value = `profile:${profile.id}`;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setIdentity(value)}
                      style={[styles.identityOption, identity === value && styles.identityOptionActive]}
                    >
                      <MaterialIcons name="badge" size={18} color={identity === value ? Colors.primary700 : Colors.slate500} />
                      <View style={styles.flex}>
                        <Text style={styles.identityTitle}>
                          {COLLABORATION_ROLE_LABELS[profile.role] || profile.role}
                        </Text>
                        <Text style={styles.identityMeta}>Perfil de colaboração</Text>
                      </View>
                      {identity === value ? <MaterialIcons name="check-circle" size={20} color={Colors.primary700} /> : null}
                    </Pressable>
                  );
                })}
                {publishingOrganizations.map((organization) => {
                  const value = `organization:${organization.id}`;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setIdentity(value)}
                      style={[styles.identityOption, identity === value && styles.identityOptionActive]}
                    >
                      <MaterialIcons name="business" size={18} color={identity === value ? Colors.primary700 : Colors.slate500} />
                      <View style={styles.flex}>
                        <Text style={styles.identityTitle}>
                          {organization.name}
                        </Text>
                        <Text style={styles.identityMeta}>Organização</Text>
                      </View>
                      {identity === value ? <MaterialIcons name="check-circle" size={20} color={Colors.primary700} /> : null}
                    </Pressable>
                  );
                })}
                {identitiesLoading ? <Text style={styles.helperText}>Carregando identidades...</Text> : null}
              </View>

              <ChoiceChips label="Área principal" value={area} options={POST_AREAS} onChange={(value) => setArea(value as CommunityArea)} />

              <Text style={styles.fieldLabel}>Priorizar para</Text>
              <View style={styles.roleGrid}>
                {TARGET_ROLE_OPTIONS.map((role) => {
                  const active = targetRoles.includes(role.id);
                  return (
                    <Pressable key={role.id} onPress={() => toggleTargetRole(role.id)} style={[styles.roleChoice, active && styles.roleChoiceActive]}>
                      {active ? <MaterialIcons name="check" size={15} color={Colors.primary700} /> : null}
                      <Text style={[styles.roleChoiceText, active && styles.roleChoiceTextActive]}>{role.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={18} color={Colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.footer}>
            <View style={styles.audienceBox}>
              <Text style={styles.audienceLabel}>Público</Text>
              <Text style={styles.audienceValue}>{targetRoles.map(roleLabel).join(", ")}</Text>
            </View>
            <Pressable disabled={posting || mediaBusy} onPress={() => void closeComposer()} style={styles.cancelButton}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable
              disabled={posting || mediaBusy}
              onPress={() => void publish()}
              style={[styles.publishButton, (posting || mediaBusy) && styles.publishButtonDisabled]}
            >
              {posting ? (
                <ActivityIndicator size="small" color={Colors.navy900} />
              ) : (
                <MaterialIcons name="send" size={17} color={Colors.navy900} />
              )}
              <Text style={styles.publishButtonText}>
                {posting ? "Salvando..." : editing ? "Salvar" : "Publicar"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  createCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 18,
    backgroundColor: Colors.white,
    marginBottom: 14,
  },
  createCardIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.secondary50,
  },
  createCardBody: {
    flex: 1,
  },
  createCardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.ink,
  },
  createCardText: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.muted,
  },
  createCardButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accent,
  },
  composer: {
    marginBottom: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 20,
    backgroundColor: Colors.white,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: Colors.primary700,
  },
  title: {
    marginTop: 3,
    fontFamily: Fonts.brand,
    fontSize: 23,
    color: Colors.navy900,
  },
  helper: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.muted,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.slate100,
  },
  choiceBlock: {
    gap: 7,
  },
  chipScroller: {
    gap: 8,
    paddingRight: 4,
  },
  choiceChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  choiceChipActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  choiceChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.slate600,
  },
  choiceChipTextActive: {
    color: Colors.primary700,
  },
  fieldBlock: {
    gap: 7,
  },
  fieldLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.slate700,
  },
  fieldOptional: {
    fontFamily: Fonts.body,
    color: Colors.slate500,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 13,
    backgroundColor: Colors.appSurfaceSubtle,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.ink,
  },
  textarea: {
    minHeight: 108,
  },
  panel: {
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  panelTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.navy800,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    minHeight: 38,
  },
  toggleBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: Colors.slate300,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleBoxActive: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  toggleLabel: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.slate700,
  },
  surveyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  surveyTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.navy800,
  },
  surveyMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.muted,
  },
  smallAction: {
    minHeight: 34,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  smallActionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.primary700,
  },
  questionCard: {
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 14,
    backgroundColor: Colors.white,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  questionNumber: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.navy800,
  },
  twoColumns: {
    flexDirection: "row",
    gap: 10,
  },
  column: {
    flex: 1,
  },
  emptySurvey: {
    minHeight: 48,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.primary200,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    backgroundColor: Colors.primary50,
  },
  emptySurveyText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.primary700,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.accent200,
    backgroundColor: Colors.accent50,
    padding: 11,
  },
  infoBoxText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.warningStrong,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.red200,
    backgroundColor: Colors.red50,
    padding: 11,
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.danger,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 2,
  },
  audienceBox: {
    flex: 1,
  },
  audienceLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.slate500,
    textTransform: "uppercase",
  },
  audienceValue: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.navy800,
  },
  publishButton: {
    minHeight: 42,
    borderRadius: 13,
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    backgroundColor: Colors.accent,
  },
  publishButtonDisabled: {
    opacity: 0.6,
  },
  publishButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.navy900,
  },
  choiceChipDisabled: {
    opacity: 0.55,
  },
  advancedToggle: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  advancedToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  advancedToggleRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  advancedToggleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.ink,
  },
  advancedToggleAction: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  identityList: {
    gap: 7,
  },
  identityOption: {
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  identityOptionActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  identityTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  identityMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  helperText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  roleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  roleChoice: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  roleChoiceActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  roleChoiceText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  roleChoiceTextActive: {
    color: Colors.primary700,
  },
  cancelButton: {
    minHeight: 42,
    borderRadius: 13,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  cancelButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.slate700,
  },
});
