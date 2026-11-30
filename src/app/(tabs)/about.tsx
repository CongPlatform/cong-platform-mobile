import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { ComponentSize, Radius, Spacing } from "@/constants/Layout";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STORY = [
  {
    date: "09/02",
    title: "Uma vontade em comum",
    text: "O projeto começou como um TCC com propósito: criar algo social, útil e capaz de continuar existindo depois da apresentação.",
    icon: "favorite",
    soft: Colors.accent50,
    accent: Colors.accent800,
  },
  {
    date: "19/02",
    title: "Um problema real apareceu",
    text: "Ao conhecer a rotina de uma ONG, o grupo encontrou informações fragmentadas, tarefas manuais e dificuldades de organização.",
    icon: "groups",
    soft: Colors.primary50,
    accent: Colors.primary700,
  },
  {
    date: "27/05",
    title: "O problema era maior",
    text: "A pesquisa mostrou que outras organizações conviviam com planilhas espalhadas, ferramentas desconectadas e pouca flexibilidade.",
    icon: "lightbulb",
    soft: Colors.purple50,
    accent: Colors.purple700,
  },
  {
    date: "CONG",
    title: "Nasceu uma plataforma modular",
    text: "A ideia evoluiu para uma base colaborativa em que organizações podem adaptar processos, conectar pessoas e acompanhar o próprio impacto.",
    icon: "extension",
    soft: Colors.secondary50,
    accent: Colors.secondary600,
  },
];

const TEAM = [
  {
    photo: require("../../../assets/images/team/Andre-Mendes.png"),
    name: "André Mendes Moura",
    interests: "Futebol · Jogos · Música",
    about: "Gosta de futebol, jogos e música. Pretende seguir carreira como Engenheiro de Dados, trabalhando com informação, tecnologia e decisões orientadas por dados.",
  },
  {
    photo: require("../../../assets/images/team/Joao-Palumbo.png"),
    name: "João Felipe Rocha Palumbo",
    interests: "Djavan · Culinária · Café",
    about: "Gosta de música, culinária e café. Sonha em abrir sua própria cafeteria, unindo hospitalidade, criatividade e experiências marcantes.",
  },
  {
    photo: require("../../../assets/images/kelvin.png"),
    name: "Kelvin Willian Palka de Souza",
    interests: "Leitura · Culinária · Projetos sociais",
    about: "Gosta de leitura, culinária e projetos sociais. Pretende seguir Medicina, com interesse especial pelas áreas de Pediatria e Cardiologia.",
  },
];

const FEATURES = [
  { icon: "groups", title: "Conectar", text: "Organizações, voluntários, profissionais e empresas apoiadoras em uma rede de colaboração." },
  { icon: "view-module", title: "Organizar", text: "Rotinas, tarefas, atividades, perfis e módulos em um ambiente único e adaptável." },
  { icon: "insights", title: "Acompanhar", text: "Dados da operação e dos apoios transformados em informações úteis para decisões e transparência." },
];

// Apresentação do projeto, equipe e informações da CONG.
export default function About() {
  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroBadge}>
            <MaterialIcons
              name="auto-awesome"
              size={15}
              color={Colors.primary700}
            />
            <Text style={styles.heroBadgeText}>SOBRE A CONG</Text>
          </View>
          <Text style={styles.heroTitle}>A CONG começou com <Text style={styles.highlight}>propósito.</Text></Text>
          <Text style={styles.heroText}>Uma ideia de TCC cresceu quando três estudantes perceberam que tecnologia também poderia fortalecer organizações sociais.</Text>
          <View style={styles.heroLine} />
          <View style={styles.heroStats}>
            <View style={styles.heroStat}><Text style={styles.heroStatValue}>1</Text><Text style={styles.heroStatLabel}>plataforma</Text></View>
            <View style={styles.heroStat}><Text style={styles.heroStatValue}>3</Text><Text style={styles.heroStatLabel}>integrantes</Text></View>
            <View style={styles.heroStat}><Text style={styles.heroStatValue}>∞</Text><Text style={styles.heroStatLabel}>formas de ajudar</Text></View>
          </View>
        </View>

        <View style={styles.purposeCard}>
          <View style={styles.purposeIcon}><MaterialIcons name="handshake" size={24} color={Colors.primary700} /></View>
          <View style={styles.flex}>
            <Text style={styles.sectionEyebrow}>NOSSO OBJETIVO</Text>
            <Text style={styles.sectionTitle}>Fortalecer quem já gera impacto.</Text>
            <Text style={styles.paragraph}>A CONG busca reduzir processos fragmentados e oferecer uma base modular, acessível e colaborativa para gestão, participação e acompanhamento das ações sociais.</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionEyebrow}>COMO CHEGAMOS ATÉ AQUI</Text>
          <Text style={styles.sectionTitle}>Uma história construída por etapas.</Text>
          <View style={styles.timeline}>
            {STORY.map((chapter, index) => (
              <View key={chapter.date} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, { backgroundColor: chapter.accent }]}>
                    {index === STORY.length - 1 ? <MaterialIcons
                      name="check"
                      size={14}
                      color={Colors.white}
                    /> : null}
                  </View>
                  {index < STORY.length - 1 ? <View style={styles.timelineLine} /> : null}
                </View>
                <View style={[styles.storyCard, { backgroundColor: chapter.soft }]}>
                  <View style={styles.storyTop}>
                    <View style={[styles.storyIcon, { backgroundColor: Colors.white }]}>
                      <MaterialIcons
                        name={chapter.icon}
                        size={18}
                        color={chapter.accent}
                      />
                    </View>
                    <Text style={[styles.storyDate, { color: chapter.accent }]}>
                      {chapter.date}
                    </Text>
                  </View>
                  <Text style={styles.storyTitle}>{chapter.title}</Text><Text style={styles.storyText}>{chapter.text}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionEyebrow}>O QUE A PLATAFORMA FAZ</Text>
          <Text style={styles.sectionTitle}>Da conexão à rotina.</Text>
          <View style={styles.featureList}>
            {FEATURES.map((feature) => <View key={feature.title} style={styles.featureCard}>
              <View style={styles.featureIcon}>
                <MaterialIcons
                  name={feature.icon}
                  size={21}
                  color={Colors.primary700}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.featureTitle}>
                  {feature.title}
                </Text>
                <Text style={styles.featureText}>
                  {feature.text}
                </Text>
              </View>
            </View>)}
          </View>
        </View>

        <View style={styles.teamSection}>
          <Text style={styles.sectionEyebrow}>QUEM CONSTRÓI</Text>
          <Text style={styles.sectionTitle}>Equipe do TCC.</Text>
          <Text style={styles.paragraph}>Além do projeto, cada integrante tem interesses, planos e referências próprias. A equipe também é feita das pessoas por trás da CONG.</Text>
          {TEAM.map((member) => <View key={member.name} style={styles.memberCard}>
            <Image
              source={member.photo}
              style={styles.memberAvatar}
              resizeMode="cover"
              accessibilityLabel={`Foto de ${member.name}`}
            />
            <View style={styles.flex}>
              <Text style={styles.memberName}>
                {member.name}
              </Text>
              <Text style={styles.memberRole}>
                {member.interests}
              </Text>
              <Text style={styles.memberText}>
                {member.about}
              </Text>
            </View>
          </View>)}
        </View>

        <View style={styles.finalCard}>
          <MaterialIcons
            name="favorite"
            size={24}
            color={Colors.secondary600}
          />
          <Text style={styles.finalTitle}>Construída com organizações, não apenas para elas.</Text>
          <Text style={styles.finalText}>Pesquisa, desenvolvimento e testes orientam as decisões da CONG para que a plataforma continue próxima de quem realmente vai usá-la.</Text>
        </View>
        <Text style={styles.footer}>CONG · Construtor Operacional para ONGs · TCC 2026</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  content: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 13,
    paddingBottom: 42,
    gap: Spacing.xxl,
  },
  flex: {
    flex: 1,
  },
  hero: {
    gap: 11,
    padding: Spacing.xxl,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  heroBadgeText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    letterSpacing: 1,
    color: Colors.primary700,
    fontWeight: "800",
  },
  heroTitle: {
    fontFamily: Fonts.brand,
    fontSize: 34,
    lineHeight: 40,
    color: Colors.ink,
  },
  highlight: {
    backgroundColor: Colors.accent100,
  },
  heroText: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: Colors.slate600,
  },
  heroLine: {
    height: 3,
    width: 74,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accent,
  },
  heroStats: {
    flexDirection: "row",
    gap: 8,
  },
  heroStat: {
    flex: 1,
    padding: 10,
    borderRadius: 13,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  heroStatValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 19,
    color: Colors.ink,
    fontWeight: "900",
  },
  heroStatLabel: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 8,
    color: Colors.muted,
  },
  purposeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 17,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.accent200,
    backgroundColor: Colors.accent50,
  },
  purposeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  section: {
    gap: 10,
  },
  sectionEyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    letterSpacing: 1,
    color: Colors.primary700,
    fontWeight: "800",
  },
  sectionTitle: {
    fontFamily: Fonts.brand,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.ink,
  },
  paragraph: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 18,
    color: Colors.slate600,
  },
  timeline: {
    gap: 0,
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  timelineRail: {
    width: 24,
    alignItems: "center",
  },
  timelineDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: Colors.white,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.border,
  },
  storyCard: {
    flex: 1,
    gap: 6,
    marginBottom: 10,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  storyTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  storyIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  storyDate: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    fontWeight: "800",
  },
  storyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 13,
    color: Colors.ink,
    fontWeight: "800",
  },
  storyText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 16,
    color: Colors.slate600,
  },
  featureList: {
    gap: 8,
  },
  featureCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  featureIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  featureTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 12,
    color: Colors.ink,
    fontWeight: "800",
  },
  featureText: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 16,
    color: Colors.slate600,
  },
  teamSection: {
    gap: 9,
    padding: Spacing.xl,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  memberCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  memberAvatar: {
    width: ComponentSize.teamPhotoWidth,
    height: ComponentSize.teamPhotoHeight,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary50,
  },
  memberName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  memberRole: {
    marginTop: 1,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 8,
    letterSpacing: 0.3,
    color: Colors.secondary600,
    fontWeight: "800",
  },
  memberText: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  finalCard: {
    alignItems: "center",
    gap: 7,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  finalTitle: {
    fontFamily: Fonts.brand,
    fontSize: 20,
    lineHeight: 25,
    textAlign: "center",
    color: Colors.ink,
  },
  finalText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    color: Colors.slate600,
  },
  footer: {
    textAlign: "center",
    fontFamily: Fonts.bodyMedium,
    fontSize: 9,
    color: Colors.slate500,
  },
});
