import axios from 'axios';
import { AnswerGenerationRequest } from '../types/ai';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

export async function generateAnswer(data: AnswerGenerationRequest): Promise<string> {
    try {
        const response = await apiClient.post<string>('/api/ai/generate', data);
        return response.data;
    } catch (error) {
        if (axios.isAxiosError(error)) {
            throw new Error(error.response?.data?.title || error.message || 'Failed to generate answer');
        }
        throw new Error('An unexpected error occurred');
    }
}

export async function apiTest(): Promise<string> {
    try {
        const response = await apiClient.get<string>('/api/ai/api-test');
        if (response.status === 200) {
            return response.data; // Should be "Backend OK"
        }
        throw new Error(`Unexpected status: ${response.status}`);
    } catch (error) {
         if (axios.isAxiosError(error)) {
            throw new Error(error.response?.data?.error || error.message || 'API Test Failed');
        }
        throw new Error('An unexpected error occurred during API test');
    }
}

export async function localLlmTest(prompt: string = "Hello"): Promise<string> {
    try {
        const response = await apiClient.get<string>('/api/ai/llm-test', {
            params: { prompt }
        });
        if (response.status === 200) {
            return response.data;
        }
        throw new Error(`Unexpected status: ${response.status}`);
    } catch (error) {
        if (axios.isAxiosError(error)) {
            throw new Error(error.response?.data?.error || error.message || 'LLM Test Failed');
        }
        throw new Error('An unexpected error occurred during LLM test');
    }
}

// Deprecated: kept for compatibility if needed, but redirects to apiTest
export async function testApi(prompt: string): Promise<string> {
    return apiTest();
}
