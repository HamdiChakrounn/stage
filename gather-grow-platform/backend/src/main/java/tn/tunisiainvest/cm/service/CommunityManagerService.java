package tn.tunisiainvest.cm.service;

import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tn.tunisiainvest.cm.dto.AlternativePostRequest;
import tn.tunisiainvest.cm.dto.CalendarEntryResponse;
import tn.tunisiainvest.cm.dto.ConfigurationRequest;
import tn.tunisiainvest.cm.dto.ConfigurationResponse;
import tn.tunisiainvest.cm.dto.EditPostRequest;
import tn.tunisiainvest.cm.dto.GeneratedContent;
import tn.tunisiainvest.cm.dto.GeneratePostRequest;
import tn.tunisiainvest.cm.dto.GenerationContext;
import tn.tunisiainvest.cm.dto.PostResponse;
import tn.tunisiainvest.cm.dto.ServiceDescriptionResponse;
import tn.tunisiainvest.cm.dto.StatisticsResponse;
import tn.tunisiainvest.cm.dto.SubscriptionResponse;
import tn.tunisiainvest.cm.dto.SuggestionResponse;
import tn.tunisiainvest.cm.model.CMConfiguration;
import tn.tunisiainvest.cm.model.ContentType;
import tn.tunisiainvest.cm.model.Frequency;
import tn.tunisiainvest.cm.model.Language;
import tn.tunisiainvest.cm.model.Network;
import tn.tunisiainvest.cm.model.Post;
import tn.tunisiainvest.cm.model.PostStatus;
import tn.tunisiainvest.cm.model.Subscription;
import tn.tunisiainvest.cm.model.SubscriptionStatus;
import tn.tunisiainvest.cm.model.Suggestion;
import tn.tunisiainvest.cm.model.SuggestionStatus;
import tn.tunisiainvest.cm.model.Tone;
import tn.tunisiainvest.cm.repository.CMConfigurationRepository;
import tn.tunisiainvest.cm.repository.PostRepository;
import tn.tunisiainvest.cm.repository.SubscriptionRepository;
import tn.tunisiainvest.cm.repository.SuggestionRepository;

@Service
public class CommunityManagerService {

    private static final BigDecimal MONTHLY_PRICE = BigDecimal.valueOf(99);

    private final SubscriptionRepository subscriptionRepository;
    private final CMConfigurationRepository configurationRepository;
    private final PostRepository postRepository;
    private final SuggestionRepository suggestionRepository;
    private final GroqContentService groqContentService;

    public CommunityManagerService(
            SubscriptionRepository subscriptionRepository,
            CMConfigurationRepository configurationRepository,
            PostRepository postRepository,
            SuggestionRepository suggestionRepository,
            GroqContentService groqContentService
    ) {
        this.subscriptionRepository = subscriptionRepository;
        this.configurationRepository = configurationRepository;
        this.postRepository = postRepository;
        this.suggestionRepository = suggestionRepository;
        this.groqContentService = groqContentService;
    }

    public ServiceDescriptionResponse getServiceDescription() {
        return new ServiceDescriptionResponse(
                "Community Manager Virtuel IA",
                "Generation assistee par IA de contenus LinkedIn, Facebook et Instagram avec validation humaine obligatoire.",
                MONTHLY_PRICE,
                "EUR",
                enumNames(Network.values()),
                List.of("generated", "pending validation", "validate/edit/alternative/reject", "ready to publish"),
                enumNames(ContentType.values())
        );
    }

    @Transactional
    public SubscriptionResponse initiateSubscription(String userEmail) {
        Subscription subscription = new Subscription();
        subscription.setUserEmail(userEmail);
        subscription.setMonthlyPrice(MONTHLY_PRICE);
        subscription.setCurrency("EUR");
        subscription.setStatus(SubscriptionStatus.PENDING);
        Subscription saved = subscriptionRepository.save(subscription);
        return toSubscriptionResponse(saved, "https://www.paypal.com/checkoutnow?subscriptionId=pending-" + saved.getId());
    }

    @Transactional
    public SubscriptionResponse confirmSubscription(String userEmail, String paypalSubscriptionId) {
        Subscription subscription = subscriptionRepository.findFirstByUserEmailOrderByCreatedAtDesc(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found for " + userEmail));
        subscription.setPaypalSubscriptionId(paypalSubscriptionId);
        subscription.setStatus(SubscriptionStatus.ACTIVE);
        subscription.setStartedAt(Instant.now());
        return toSubscriptionResponse(subscriptionRepository.save(subscription), null);
    }

    @Transactional
    public void unsubscribe(String userEmail) {
        Subscription subscription = subscriptionRepository.findFirstByUserEmailAndStatusOrderByCreatedAtDesc(
                        userEmail,
                        SubscriptionStatus.ACTIVE
                )
                .orElseThrow(() -> new ResourceNotFoundException("Active subscription not found for " + userEmail));
        subscription.setStatus(SubscriptionStatus.CANCELLED);
        subscription.setCancelledAt(Instant.now());
    }

    @Transactional
    public ConfigurationResponse updateConfiguration(ConfigurationRequest request) {
        Subscription subscription = subscriptionRepository.findFirstByUserEmailOrderByCreatedAtDesc(request.userEmail())
                .orElseGet(() -> {
                    Subscription created = new Subscription();
                    created.setUserEmail(request.userEmail());
                    created.setStatus(SubscriptionStatus.PENDING);
                    created.setMonthlyPrice(MONTHLY_PRICE);
                    created.setCurrency("EUR");
                    return subscriptionRepository.save(created);
                });

        CMConfiguration configuration = configurationRepository.findBySubscriptionId(subscription.getId())
                .orElseGet(() -> {
                    CMConfiguration created = new CMConfiguration();
                    created.setSubscription(subscription);
                    return created;
                });

        configuration.setTargetNetworks(new HashSet<>(request.targetNetworks()));
        configuration.setTone(request.tone() == null ? Tone.PROFESSIONAL : request.tone());
        configuration.setLanguage(request.language() == null ? Language.FRENCH : request.language());
        configuration.setFrequency(request.frequency() == null ? Frequency.THREE_POSTS_PER_WEEK : request.frequency());
        configuration.setSector(request.sector());
        configuration.setKeywords(request.keywords() == null ? Set.of() : request.keywords());
        configuration.setProfileDescription(request.profileDescription());

        return toConfigurationResponse(configurationRepository.save(configuration));
    }

    @Transactional(readOnly = true)
    public List<CalendarEntryResponse> getCalendar(String userEmail) {
        CMConfiguration configuration = findConfiguration(userEmail);
        LocalDate start = LocalDate.now();
        LocalDate end = start.plusDays(13);
        Map<LocalDate, List<PostResponse>> postsByDate = postRepository
                .findByConfigurationAndPlannedDateBetweenOrderByPlannedDateAsc(configuration, start, end)
                .stream()
                .map(this::toPostResponse)
                .collect(Collectors.groupingBy(PostResponse::plannedDate));

        ContentType[] types = ContentType.values();
        List<CalendarEntryResponse> calendar = new ArrayList<>();
        for (int i = 0; i < 14; i++) {
            LocalDate date = start.plusDays(i);
            calendar.add(new CalendarEntryResponse(date, types[i % types.length], postsByDate.getOrDefault(date, List.of())));
        }
        return calendar;
    }

    @Transactional
    public List<PostResponse> generatePosts(GeneratePostRequest request) {
        CMConfiguration configuration = findConfiguration(request.userEmail());
        Set<Network> networks = request.networks() == null || request.networks().isEmpty()
                ? configuration.getTargetNetworks()
                : request.networks();
        ContentType contentType = request.contentType() == null ? ContentType.EXPERT_ADVICE : request.contentType();

        List<PostResponse> responses = new ArrayList<>();
        for (Network network : networks) {
            GeneratedContent content = groqContentService.generate(new GenerationContext(
                    network,
                    contentType,
                    configuration.getTone(),
                    configuration.getLanguage(),
                    configuration.getFrequency(),
                    configuration.getSector(),
                    configuration.getKeywords(),
                    configuration.getProfileDescription(),
                    request.topic(),
                    request.additionalInstructions()
            ));
            Post post = buildPost(configuration, network, contentType, content, request.plannedDate());
            responses.add(toPostResponse(postRepository.save(post)));
        }
        return responses;
    }

    @Transactional(readOnly = true)
    public List<PostResponse> listPosts(
            String userEmail,
            ContentType contentType,
            Network network,
            LocalDate from,
            LocalDate to,
            PostStatus status
    ) {
        CMConfiguration configuration = findConfiguration(userEmail);
        Specification<Post> specification = (root, query, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("configuration"), configuration));
            if (contentType != null) {
                predicates.add(builder.equal(root.get("contentType"), contentType));
            }
            if (network != null) {
                predicates.add(builder.equal(root.get("network"), network));
            }
            if (status != null) {
                predicates.add(builder.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates.add(builder.greaterThanOrEqualTo(root.get("plannedDate"), from));
            }
            if (to != null) {
                predicates.add(builder.lessThanOrEqualTo(root.get("plannedDate"), to));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };

        return postRepository.findAll(specification).stream()
                .sorted(Comparator.comparing(Post::getPlannedDate, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Post::getCreatedAt).reversed())
                .map(this::toPostResponse)
                .toList();
    }

    @Transactional
    public PostResponse validatePost(Long postId, String userEmail) {
        Post post = findOwnedPost(postId, userEmail);
        post.setStatus(PostStatus.READY_TO_PUBLISH);
        post.setValidatedAt(Instant.now());
        return toPostResponse(post);
    }

    @Transactional
    public PostResponse editPost(Long postId, EditPostRequest request) {
        Post post = findOwnedPost(postId, request.userEmail());
        post.setText(request.text());
        post.setStatus(PostStatus.PENDING_VALIDATION);
        return toPostResponse(post);
    }

    @Transactional
    public PostResponse generateAlternative(Long postId, AlternativePostRequest request) {
        Post original = findOwnedPost(postId, request.userEmail());
        CMConfiguration configuration = original.getConfiguration();
        GeneratedContent content = groqContentService.generate(new GenerationContext(
                original.getNetwork(),
                original.getContentType(),
                configuration.getTone(),
                configuration.getLanguage(),
                configuration.getFrequency(),
                configuration.getSector(),
                configuration.getKeywords(),
                configuration.getProfileDescription(),
                "Alternative pour ce post: " + original.getText(),
                request.additionalInstructions()
        ));
        Post alternative = buildPost(
                configuration,
                original.getNetwork(),
                original.getContentType(),
                content,
                original.getPlannedDate()
        );
        return toPostResponse(postRepository.save(alternative));
    }

    @Transactional
    public void rejectPost(Long postId, String userEmail) {
        Post post = findOwnedPost(postId, userEmail);
        post.setStatus(PostStatus.REJECTED);
        post.setRejectedAt(Instant.now());
    }

    @Transactional
    public List<SuggestionResponse> getSuggestions(String userEmail) {
        CMConfiguration configuration = findConfiguration(userEmail);
        List<Suggestion> suggestions = suggestionRepository
                .findByConfigurationAndStatusOrderBySuggestedDateAscCreatedAtDesc(configuration, SuggestionStatus.NEW);
        if (suggestions.isEmpty()) {
            suggestions = createDefaultSuggestions(configuration);
        }
        return suggestions.stream().map(this::toSuggestionResponse).toList();
    }

    @Transactional(readOnly = true)
    public StatisticsResponse getStatistics(String userEmail) {
        CMConfiguration configuration = findConfiguration(userEmail);
        List<Post> posts = postRepository.findByConfigurationOrderByPlannedDateAscCreatedAtDesc(configuration);
        long generated = posts.size();
        long validated = posts.stream().filter(post -> post.getStatus() == PostStatus.READY_TO_PUBLISH).count();
        double validationRate = generated == 0 ? 0 : (validated * 100.0) / generated;

        ContentType mostUsedType = mostUsed(posts, Post::getContentType);
        Network mostUsedNetwork = mostUsed(posts, Post::getNetwork);
        Map<String, Long> byStatus = posts.stream()
                .collect(Collectors.groupingBy(post -> post.getStatus().name(), Collectors.counting()));

        return new StatisticsResponse(generated, validated, validationRate, mostUsedType, mostUsedNetwork, byStatus);
    }

    private Post buildPost(
            CMConfiguration configuration,
            Network network,
            ContentType contentType,
            GeneratedContent content,
            LocalDate plannedDate
    ) {
        Post post = new Post();
        post.setConfiguration(configuration);
        post.setNetwork(network);
        post.setContentType(contentType);
        post.setStatus(PostStatus.PENDING_VALIDATION);
        post.setText(content.text());
        post.setImageDescription(content.imageDescription());
        post.setHashtags(content.hashtags());
        post.setCallToAction(content.callToAction());
        post.setPlannedDate(plannedDate);
        post.setGeneratedByFallback(content.fallback());
        post.setGenerationNotice(content.notice());
        return post;
    }

    private List<Suggestion> createDefaultSuggestions(CMConfiguration configuration) {
        LocalDate today = LocalDate.now();
        List<Suggestion> defaults = List.of(
                suggestion(configuration, ContentType.LISTING_PROMO, "Mettre en avant une nouvelle opportunite", "Transformer une annonce ou un listing recent en post multi-reseau.", today.plusDays(1)),
                suggestion(configuration, ContentType.EXPERT_ADVICE, "Partager un conseil sectoriel", "Publier une recommandation concrete liee au secteur " + configuration.getSector() + ".", today.plusDays(3)),
                suggestion(configuration, ContentType.ENGAGING_CONTENT, "Lancer une question ouverte", "Inviter la communaute a reagir sur une tendance ou un besoin client.", today.plusDays(5))
        );
        return suggestionRepository.saveAll(defaults);
    }

    private Suggestion suggestion(
            CMConfiguration configuration,
            ContentType contentType,
            String title,
            String description,
            LocalDate date
    ) {
        Suggestion suggestion = new Suggestion();
        suggestion.setConfiguration(configuration);
        suggestion.setContentType(contentType);
        suggestion.setTitle(title);
        suggestion.setDescription(description);
        suggestion.setSuggestedDate(date);
        suggestion.setStatus(SuggestionStatus.NEW);
        return suggestion;
    }

    private CMConfiguration findConfiguration(String userEmail) {
        if (!StringUtils.hasText(userEmail)) {
            throw new IllegalArgumentException("userEmail is required");
        }
        return configurationRepository.findFirstBySubscriptionUserEmailOrderByUpdatedAtDesc(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Configuration not found for " + userEmail));
    }

    private Post findOwnedPost(Long postId, String userEmail) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found: " + postId));
        String owner = post.getConfiguration().getSubscription().getUserEmail();
        if (!owner.equals(userEmail)) {
            throw new ResourceNotFoundException("Post not found: " + postId);
        }
        return post;
    }

    private SubscriptionResponse toSubscriptionResponse(Subscription subscription, String approvalUrl) {
        return new SubscriptionResponse(
                subscription.getId(),
                subscription.getUserEmail(),
                subscription.getStatus(),
                subscription.getMonthlyPrice(),
                subscription.getCurrency(),
                subscription.getPaypalSubscriptionId(),
                approvalUrl,
                subscription.getStartedAt(),
                subscription.getCancelledAt()
        );
    }

    private ConfigurationResponse toConfigurationResponse(CMConfiguration configuration) {
        return new ConfigurationResponse(
                configuration.getId(),
                configuration.getSubscription().getId(),
                configuration.getTargetNetworks(),
                configuration.getTone(),
                configuration.getLanguage(),
                configuration.getFrequency(),
                configuration.getSector(),
                configuration.getKeywords(),
                configuration.getProfileDescription(),
                configuration.getCreatedAt(),
                configuration.getUpdatedAt()
        );
    }

    private PostResponse toPostResponse(Post post) {
        return new PostResponse(
                post.getId(),
                post.getNetwork(),
                post.getContentType(),
                post.getStatus(),
                post.getText(),
                post.getImageDescription(),
                post.getHashtags(),
                post.getCallToAction(),
                post.getPlannedDate(),
                post.isGeneratedByFallback(),
                post.getGenerationNotice(),
                post.getCreatedAt(),
                post.getUpdatedAt(),
                post.getValidatedAt(),
                post.getRejectedAt()
        );
    }

    private SuggestionResponse toSuggestionResponse(Suggestion suggestion) {
        return new SuggestionResponse(
                suggestion.getId(),
                suggestion.getContentType(),
                suggestion.getTitle(),
                suggestion.getDescription(),
                suggestion.getSuggestedDate(),
                suggestion.getStatus(),
                suggestion.getCreatedAt()
        );
    }

    private <T> T mostUsed(List<Post> posts, Function<Post, T> mapper) {
        return posts.stream()
                .map(mapper)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()))
                .entrySet()
                .stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
    }

    private List<String> enumNames(Enum<?>[] values) {
        return Arrays.stream(values).map(Enum::name).toList();
    }
}
