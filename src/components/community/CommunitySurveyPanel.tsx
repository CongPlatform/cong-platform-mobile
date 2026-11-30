import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  closeCommunitySurvey,
  getCommunitySurvey,
  getCommunitySurveyResults,
  publishCommunitySurveyResults,
  submitCommunitySurveyResponse,
  type CommunitySurvey,
  type CommunitySurveyAnswerInput,
  type CommunitySurveyResults,
} from "@/services/communityApiService";
import type { CommunityPost } from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface Props {
  post: CommunityPost;
  onPostUpdated?: (post: CommunityPost) => void;
}

type Draft = Record<
  string,
  { text?: string; numeric?: number; optionIds?: string[] }
>;

// Respostas e resultados das pesquisas da comunidade.
export default function CommunitySurveyPanel({ post, onPostUpdated }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [survey, setSurvey] = useState<CommunitySurvey | null>(null);
  const [results, setResults] = useState<CommunitySurveyResults | null>(null);
  const [answers, setAnswers] = useState<Draft>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canManage = Boolean(post.permissions?.canEdit);

  useEffect(() => {
    if (!expanded || survey) return;
    setLoading(true);
    setError(null);
    void getCommunitySurvey(post.id)
      .then(setSurvey)
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Não foi possível carregar a pesquisa."))
      .finally(() => setLoading(false));
  }, [expanded, post.id, survey]);

  const missingRequired = useMemo(() => {
    if (!survey) return false;
    return survey.questions.some((question) => {
      if (!question.required) return false;
      const answer = answers[question.id];
      if (question.type === "scale") return typeof answer?.numeric !== "number";
      if (question.type === "single_choice" || question.type === "multiple_choice") return !answer?.optionIds?.length;
      return !answer?.text?.trim();
    });
  }, [answers, survey]);

  function toggleOption(questionId: string, optionId: string, multiple: boolean) {
    setAnswers((current) => {
      const previous = current[questionId]?.optionIds ?? [];
      const optionIds = multiple
        ? previous.includes(optionId)
          ? previous.filter((id) => id !== optionId)
          : [...previous, optionId]
        : [optionId];
      return { ...current, [questionId]: { optionIds } };
    });
  }

  // Envia as respostas da pesquisa.
  async function submit() {
    if (!survey || submitting || missingRequired) return;
    const payload: CommunitySurveyAnswerInput[] = [];
    for (const question of survey.questions) {
      const answer = answers[question.id];
      if (!answer) continue;
      if (question.type === "scale" && typeof answer.numeric === "number") {
        payload.push({ questionId: question.id, numericValue: answer.numeric });
      } else if ((question.type === "single_choice" || question.type === "multiple_choice") && answer.optionIds?.length) {
        payload.push({ questionId: question.id, optionIds: answer.optionIds });
      } else if ((question.type === "short_text" || question.type === "long_text") && answer.text?.trim()) {
        payload.push({ questionId: question.id, textValue: answer.text.trim() });
      }
    }
    setSubmitting(true);
    setError(null);
    try {
      const next = await submitCommunitySurveyResponse(post.id, payload);
      setSurvey(next);
      setAnswers({});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar as respostas.");
    } finally {
      setSubmitting(false);
    }
  }

  // Carrega os resultados disponíveis.
  async function loadResults() {
    setLoading(true);
    setError(null);
    try {
      setResults(await getCommunitySurveyResults(post.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar os resultados.");
    } finally {
      setLoading(false);
    }
  }

  // Encerra a participação na pesquisa.
  async function closeSurvey() {
    setSubmitting(true);
    setError(null);
    try {
      setSurvey(await closeCommunitySurvey(post.id));
      await loadResults();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível encerrar a pesquisa.");
    } finally {
      setSubmitting(false);
    }
  }

  // Publica os resultados quando permitido.
  async function publishResults() {
    setSubmitting(true);
    setError(null);
    try {
      const created = await publishCommunitySurveyResults(post.id);
      onPostUpdated?.(created);
      if (survey) setSurvey({ ...survey, resultsPostId: created.id });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível publicar os resultados.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={() => setExpanded((value) => !value)} style={styles.openButton}>
        <MaterialIcons name="poll" size={19} color={Colors.primary700} />
        <View style={styles.flex}>
          <Text style={styles.openTitle}>Pesquisa da CONG</Text>
          <Text style={styles.openMeta}>
            {survey ? `${survey.responseCount} respostas · ${survey.status === "open" ? "aberta" : "encerrada"}` : "Responder ou visualizar resultados"}
          </Text>
        </View>
        <MaterialIcons name={expanded ? "expand-less" : "expand-more"} size={21} color={Colors.primary700} />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          {loading && !survey ? <ActivityIndicator color={Colors.primary700} /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {survey ? (
            <>
              <View style={styles.surveyMetaRow}>
                <Text style={styles.metaText}>{survey.anonymous ? "Respostas anônimas" : "Participantes identificados"}</Text>
                <Text style={styles.metaText}>{survey.responseCount} resposta{survey.responseCount === 1 ? "" : "s"}</Text>
              </View>

              {survey.alreadyResponded ? (
                <View style={styles.successBox}>
                  <MaterialIcons name="check-circle" size={19} color={Colors.successStrong} />
                  <Text style={styles.successText}>Sua resposta já foi registrada.</Text>
                </View>
              ) : survey.status === "closed" ? (
                <View style={styles.infoBox}><Text style={styles.infoText}>Esta pesquisa já foi encerrada.</Text></View>
              ) : (
                <View style={styles.questions}>
                  {survey.questions.map((question, index) => (
                    <View key={question.id} style={styles.question}>
                      <Text style={styles.questionTitle}>{index + 1}. {question.prompt}{question.required ? " *" : ""}</Text>
                      {question.type === "short_text" || question.type === "long_text" ? (
                        <TextInput
                          value={answers[question.id]?.text ?? ""}
                          onChangeText={(text) => setAnswers((current) => ({ ...current, [question.id]: { text } }))}
                          multiline={question.type === "long_text"}
                          textAlignVertical="top"
                          placeholder="Sua resposta"
                          placeholderTextColor={Colors.slate400}
                          style={[styles.input, question.type === "long_text" && styles.longInput]}
                        />
                      ) : null}

                      {question.type === "single_choice" || question.type === "multiple_choice" ? (
                        <View style={styles.options}>
                          {question.options.map((option) => {
                            const selected = answers[question.id]?.optionIds?.includes(option.id) ?? false;
                            return (
                              <Pressable
                                key={option.id}
                                onPress={() => toggleOption(question.id, option.id, question.type === "multiple_choice")}
                                style={[styles.option, selected && styles.optionSelected]}
                              >
                                <MaterialIcons
                                  name={selected ? "check-circle" : "radio-button-unchecked"}
                                  size={18}
                                  color={selected ? Colors.primary700 : Colors.slate400}
                                />
                                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}

                      {question.type === "scale" ? (
                        <View style={styles.scaleRow}>
                          {Array.from({ length: Math.min(10, (question.scaleMax ?? 5) - (question.scaleMin ?? 1) + 1) }, (_, offset) => (question.scaleMin ?? 1) + offset).map((value) => {
                            const selected = answers[question.id]?.numeric === value;
                            return (
                              <Pressable
                                key={value}
                                onPress={() => setAnswers((current) => ({ ...current, [question.id]: { numeric: value } }))}
                                style={[styles.scale, selected && styles.scaleSelected]}
                              >
                                <Text style={[styles.scaleText, selected && styles.scaleTextSelected]}>{value}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ))}
                  <Pressable
                    disabled={submitting || missingRequired}
                    onPress={() => void submit()}
                    style={[styles.primaryButton, (submitting || missingRequired) && styles.disabled]}
                  >
                    {submitting ? <ActivityIndicator size="small" color={Colors.white} /> : <MaterialIcons name="send" size={16} color={Colors.white} />}
                    <Text style={styles.primaryText}>Enviar respostas</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.resultActions}>
                <Pressable onPress={() => void loadResults()} disabled={loading} style={styles.secondaryButton}>
                  <MaterialIcons name="bar-chart" size={17} color={Colors.primary700} />
                  <Text style={styles.secondaryText}>Ver resultados</Text>
                </Pressable>
                {canManage && survey.status === "open" ? (
                  <Pressable
                    onPress={() => void closeSurvey()}
                    disabled={submitting}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryText}>Encerrar</Text>
                  </Pressable>
                ) : null}
                {canManage && survey.status === "closed" && !survey.resultsPostId ? (
                  <Pressable
                    onPress={() => void publishResults()}
                    disabled={submitting}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryText}>Publicar resultados</Text>
                  </Pressable>
                ) : null}
              </View>

              {results ? (
                <View style={styles.resultsBox}>
                  <Text style={styles.resultsTitle}>Resultados · {results.responseCount} respostas</Text>
                  {results.questions.map((question) => (
                    <View key={question.id} style={styles.resultQuestion}>
                      <Text style={styles.questionTitle}>{question.prompt}</Text>
                      {typeof question.average === "number" ? <Text style={styles.resultValue}>Média: {question.average.toFixed(1)}</Text> : null}
                      {question.options.map((option) => (
                        <View key={option.id} style={styles.resultOption}>
                          <Text style={styles.resultOptionLabel}>{option.label}</Text>
                          <Text style={styles.resultOptionValue}>{option.count} · {Math.round(option.percentage)}%</Text>
                        </View>
                      ))}
                      {question.textAnswers.slice(0, 3).map((answer, index) => <Text key={`${question.id}:${index}`} style={styles.textAnswer}>“{answer}”</Text>)}
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primary100,
    backgroundColor: Colors.primary50,
    overflow: "hidden",
  },
  flex: {
    flex: 1,
  },
  openButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  openTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.primary800,
  },
  openMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.slate600,
  },
  body: {
    gap: 12,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.primary100,
    backgroundColor: Colors.white,
  },
  surveyMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  metaText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate500,
  },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 10,
    borderRadius: 11,
    backgroundColor: Colors.successSoft,
  },
  successText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.successStrong,
  },
  infoBox: {
    padding: 10,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  infoText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.slate600,
  },
  questions: {
    gap: 11,
  },
  question: {
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  questionTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.ink,
  },
  input: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.slate200,
    paddingHorizontal: 10,
    backgroundColor: Colors.white,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.ink,
  },
  longInput: {
    minHeight: 86,
    paddingVertical: 9,
  },
  options: {
    gap: 6,
  },
  option: {
    minHeight: 38,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  optionSelected: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  optionText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.slate700,
  },
  optionTextSelected: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary700,
  },
  scaleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  scale: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.slate200,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  scaleSelected: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  scaleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.slate700,
  },
  scaleTextSelected: {
    color: Colors.white,
  },
  primaryButton: {
    minHeight: 40,
    alignSelf: "flex-start",
    paddingHorizontal: 13,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primary700,
  },
  primaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.5,
  },
  resultActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  secondaryButton: {
    minHeight: 37,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  secondaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  resultsBox: {
    gap: 10,
    paddingTop: 4,
  },
  resultsTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  resultQuestion: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.slate100,
  },
  resultValue: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.primary700,
  },
  resultOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  resultOptionLabel: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.slate600,
  },
  resultOptionValue: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.ink,
  },
  textAnswer: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
});
