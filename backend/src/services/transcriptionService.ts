/**
 * Transcription Service
 * Handles speech-to-text conversion using ElevenLabs API
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import { logger } from '../utils/logger';
import { config } from '../config/env';
import { withRetry } from '../utils/retry';

interface TranscriptionResult {
  text: string;
  confidence?: number;
}

class TranscriptionService {
  private readonly ELEVENLABS_API_KEY = config.ELEVENLABS_API_KEY;
  private readonly ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1';

  /**
   * Transcribe audio file using ElevenLabs API
   */
  async transcribeAudio(filePath: string): Promise<TranscriptionResult> {
    try {
      if (!this.ELEVENLABS_API_KEY) {
        logger.warn('ElevenLabs API key not configured, using fallback');
        return this.fallbackTranscription(filePath, 'API key not configured');
      }

      logger.info('Starting transcription with ElevenLabs', { filePath });

      // Check if file exists
      if (!fs.existsSync(filePath)) {
        throw new Error(`Audio file not found: ${filePath}`);
      }

      // Call ElevenLabs speech-to-text API with bounded retry for 429/5xx/network failures
      const response = await withRetry(
        async () => {
          const formData = new FormData();
          const fileStream = fs.createReadStream(filePath);
          formData.append('file', fileStream);
          formData.append('model_id', 'scribe_v2');

          return axios.post(`${this.ELEVENLABS_BASE_URL}/speech-to-text`, formData, {
            headers: {
              ...formData.getHeaders(),
              'xi-api-key': this.ELEVENLABS_API_KEY,
            },
            timeout: 120000, // 2 minute timeout for large files
          });
        },
        { retries: 2 }
      );

      logger.info('Transcription completed successfully', {
        textLength: response.data.text?.length || 0,
      });

      return {
        text: response.data.text || '',
        confidence: response.data.confidence,
      };
    } catch (error: unknown) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const errorDetail = axios.isAxiosError(error)
        ? (error.response?.data?.detail?.message ?? error.message)
        : error instanceof Error
          ? error.message
          : String(error);

      logger.error('ElevenLabs transcription failed', {
        error: errorDetail,
        status,
      });

      // Fallback to simple transcription
      logger.info('Falling back to placeholder transcription');
      return this.fallbackTranscription(filePath, errorDetail);
    }
  }

  /**
   * Fallback transcription when API fails
   * Returns a placeholder message
   */
  private fallbackTranscription(filePath: string, errorReason?: string): TranscriptionResult {
    try {
      const fileName = path.basename(filePath) || 'recording';
      const fileSize = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
      const fileSizeMB = (fileSize / 1024 / 1024).toFixed(2);

      let placeholderText = `[Transcription pending for ${fileName} (${fileSizeMB}MB)]\n\n`;

      if (errorReason) {
        placeholderText += `Reason: ${errorReason}\n\n`;
      }

      placeholderText += `To enable automatic transcription:\n`;
      placeholderText += `1. Get an ElevenLabs API key from https://elevenlabs.io\n`;
      placeholderText += `2. Ensure the key has speech-to-text permissions\n`;
      placeholderText += `3. Add to .env file: ELEVENLABS_API_KEY=your_api_key_here\n`;
      placeholderText += `4. Restart the backend server\n`;
      placeholderText += `5. Re-upload the audio file to generate a full transcription`;

      logger.info('Using fallback transcription', { fileName, reason: errorReason });

      return {
        text: placeholderText,
        confidence: 0,
      };
    } catch (error) {
      logger.error('Fallback transcription failed', error);
      return {
        text: '[Transcription unavailable]',
        confidence: 0,
      };
    }
  }

  /**
   * Test API connectivity
   */
  async testAPIConnectivity(): Promise<boolean> {
    try {
      if (!this.ELEVENLABS_API_KEY) {
        logger.warn('ElevenLabs API key not configured');
        return false;
      }

      const response = await axios.get(`${this.ELEVENLABS_BASE_URL}/user`, {
        headers: {
          'xi-api-key': this.ELEVENLABS_API_KEY,
        },
        timeout: 10000,
      });

      logger.info('ElevenLabs API connectivity test passed');
      return response.status === 200;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      logger.error('ElevenLabs API connectivity test failed', {
        error: message,
        status,
      });
      return false;
    }
  }
}

export const transcriptionService = new TranscriptionService();
