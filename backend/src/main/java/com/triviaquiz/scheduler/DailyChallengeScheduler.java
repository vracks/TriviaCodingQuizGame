package com.triviaquiz.scheduler;

import com.triviaquiz.service.DailyChallengeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Component
public class DailyChallengeScheduler {

    private static final Logger log = LoggerFactory.getLogger(DailyChallengeScheduler.class);
    private final DailyChallengeService dailyChallengeService;

    public DailyChallengeScheduler(DailyChallengeService dailyChallengeService) {
        this.dailyChallengeService = dailyChallengeService;
    }

    @Scheduled(cron = "0 0 0 * * *")
    public void generateDailyChallenge() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        log.info("Generating daily challenge for {}", tomorrow);
        dailyChallengeService.generateChallenge(tomorrow);
    }
}
