package com.triviaquiz.controller;

import com.triviaquiz.model.dto.TopicResponse;
import com.triviaquiz.service.QuestionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/categories")
public class CategoryController {

    private final QuestionService questionService;

    public CategoryController(QuestionService questionService) {
        this.questionService = questionService;
    }

    @GetMapping
    public ResponseEntity<List<TopicResponse>> getCategories() {
        return ResponseEntity.ok(questionService.getAllTopicsWithCounts());
    }
}
