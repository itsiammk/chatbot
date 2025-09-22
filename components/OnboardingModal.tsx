'use client';

import { useState } from 'react';
import { useAuthenticatedFetch } from '@/lib/auth-wrapper';
import { Bot, Sparkles, X, Check, ArrowRight, ArrowLeft, Globe, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (chatbotId: string) => void;
}

interface ChatbotFormData {
  name: string;
  description: string;
  website: string;
  branding: {
    color: string;
    botName: string;
  };
}

export default function OnboardingModal({ isOpen, onClose, onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<ChatbotFormData>({
    name: '',
    description: '',
    website: '',
    branding: {
      color: '#3b82f6',
      botName: 'Assistant',
    },
  });
  
  const { authenticatedFetch } = useAuthenticatedFetch();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent as keyof ChatbotFormData],
          [child]: value,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
      }));
    }
    
    if (error) setError('');
  };

  const validateStep = (stepNumber: number) => {
    switch (stepNumber) {
      case 1:
        if (!formData.name.trim()) {
          setError('Please enter a name for your chatbot');
          return false;
        }
        if (!formData.description.trim()) {
          setError('Please provide a brief description');
          return false;
        }
        return true;
      case 2:
        if (!formData.website.trim()) {
          setError('Please enter your website URL');
          return false;
        }
        // Basic URL validation
        try {
          new URL(formData.website.startsWith('http') ? formData.website : `https://${formData.website}`);
        } catch {
          setError('Please enter a valid website URL');
          return false;
        }
        return true;
      case 3:
        if (!formData.branding.botName.trim()) {
          setError('Please enter a name for your bot');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(step + 1);
      setError('');
    }
  };

  const handleBack = () => {
    setStep(step - 1);
    setError('');
  };

  const handleCreateChatbot = async () => {
    if (!validateStep(3)) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('🚀 Starting chatbot creation...');
      console.log('📝 Form data:', formData);

      // Normalize website URL
      let websiteUrl = formData.website;
      if (!websiteUrl.startsWith('http')) {
        websiteUrl = `https://${websiteUrl}`;
      }
      const url = new URL(websiteUrl);
      const origin = url.origin;

      const requestData = {
        name: formData.name,
        description: formData.description,
        originWhitelist: [origin],
        branding: {
          color: formData.branding.color,
          avatarUrl: '', // Default empty, can be set later
          botName: formData.branding.botName,
        },
      };

      console.log('📤 Sending request data:', requestData);

      const response = await fetch('/api/chatbot-simple', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      console.log('📥 Response status:', response.status);
      console.log('📥 Response headers:', Object.fromEntries(response.headers.entries()));

      // Get response text first to handle empty responses
      const responseText = await response.text();
      console.log('📥 Raw response text:', responseText);

      if (!response.ok) {
        let errorData;
        try {
          errorData = responseText ? JSON.parse(responseText) : {};
        } catch (parseError) {
          console.error('❌ Failed to parse error response:', parseError);
          errorData = { error: `Server error (${response.status}): ${responseText || 'No response body'}` };
        }
        console.error('❌ API Error:', errorData);
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to create chatbot`);
      }

      let responseData;
      try {
        responseData = responseText ? JSON.parse(responseText) : {};
      } catch (parseError) {
        console.error('❌ Failed to parse success response:', parseError);
        throw new Error('Invalid response format from server');
      }
      
      console.log('✅ Success response:', responseData);
      
      if (!responseData.chatbot || !responseData.chatbot.chatbotId) {
        throw new Error('Invalid response: missing chatbot data');
      }

      onComplete(responseData.chatbot.chatbotId);
    } catch (err) {
      console.error('❌ Error creating chatbot:', err);
      
      // Provide more specific error messages
      let errorMessage = 'Failed to create chatbot';
      if (err instanceof Error) {
        if (err.message.includes('No authentication token')) {
          errorMessage = 'Please sign in again to continue';
        } else if (err.message.includes('Free plan allows only 1 chatbot')) {
          errorMessage = 'Free plan allows only 1 chatbot. Please upgrade to create more.';
        } else if (err.message.includes('Invalid origin format')) {
          errorMessage = 'Please enter a valid website URL';
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl">
        <Card className="gradient-card border-border/50 shadow-2xl">
          <CardHeader className="relative pb-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="absolute right-4 top-4 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
            
            <div className="flex items-center space-x-3 mb-4">
              <div className="relative">
                <Bot className="h-10 w-10 text-primary" />
                <Sparkles className="h-4 w-4 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <div>
                <CardTitle className="text-2xl gradient-text">
                  Welcome to ChatBot SaaS! 🎉
                </CardTitle>
                <CardDescription className="text-base">
                  Let&apos;s create your first AI assistant in just a few steps
                </CardDescription>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground font-medium">
                Step {step} of 3
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Progress bar */}
            <div className="mb-8">
              <div className="flex items-center justify-between">
                {[
                  { number: 1, label: 'Basic Info', icon: Bot },
                  { number: 2, label: 'Website', icon: Globe },
                  { number: 3, label: 'Customize', icon: Palette }
                ].map((stepInfo, index) => {
                  const Icon = stepInfo.icon;
                  const isActive = stepInfo.number === step;
                  const isCompleted = stepInfo.number < step;
                  const isAccessible = stepInfo.number <= step;
                  
                  return (
                    <div key={stepInfo.number} className="flex flex-col items-center space-y-2">
                      <div className="flex items-center">
                        <div
                          className={`flex items-center justify-center w-12 h-12 rounded-full border-2 transition-all duration-300 ${
                            isCompleted
                              ? 'bg-primary border-primary text-primary-foreground shadow-lg neon-blue'
                              : isActive
                              ? 'bg-primary/10 border-primary text-primary shadow-md'
                              : 'border-border/50 text-muted-foreground bg-background/50'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-5 h-5" />
                          ) : (
                            <Icon className="w-5 h-5" />
                          )}
                        </div>
                        {index < 2 && (
                          <div
                            className={`w-16 h-0.5 ml-4 transition-all duration-300 ${
                              stepInfo.number < step 
                                ? 'bg-gradient-to-r from-primary to-primary/50' 
                                : 'bg-border/30'
                            }`}
                          />
                        )}
                      </div>
                      <div className={`text-xs font-medium transition-colors ${
                        isAccessible ? 'text-foreground' : 'text-muted-foreground'
                      }`}>
                        {stepInfo.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {error && (
              <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/50">
                <CardContent className="flex items-center space-x-3 pt-4">
                  <div className="flex-shrink-0">
                    <X className="h-5 w-5 text-red-500" />
                  </div>
                  <p className="text-sm text-red-800 dark:text-red-200 font-medium">{error}</p>
                </CardContent>
              </Card>
            )}

            {/* Step Content */}
            <div className="space-y-6">
              {step === 1 && (
                <Card className="glass border-white/20">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Bot className="h-5 w-5 text-primary" />
                      <span>Tell us about your chatbot</span>
                    </CardTitle>
                    <CardDescription>
                      Give your AI assistant a name and describe its purpose
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="name" className="text-sm font-medium text-foreground">
                        Chatbot Name *
                      </label>
                      <Input
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        className="bg-background/50 border-border/50 focus:border-primary/50"
                        placeholder="e.g., Customer Support Bot"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="description" className="text-sm font-medium text-foreground">
                        Description *
                      </label>
                      <Textarea
                        id="description"
                        name="description"
                        rows={3}
                        value={formData.description}
                        onChange={handleInputChange}
                        className="bg-background/50 border-border/50 focus:border-primary/50 resize-none"
                        placeholder="Briefly describe what your chatbot will help with..."
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {step === 2 && (
                <Card className="glass border-white/20">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Globe className="h-5 w-5 text-primary" />
                      <span>Where will your chatbot live?</span>
                    </CardTitle>
                    <CardDescription>
                      Specify your website URL for security and proper embedding
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="website" className="text-sm font-medium text-foreground">
                        Website URL *
                      </label>
                      <Input
                        id="website"
                        name="website"
                        value={formData.website}
                        onChange={handleInputChange}
                        className="bg-background/50 border-border/50 focus:border-primary/50"
                        placeholder="e.g., mycompany.com or https://mycompany.com"
                      />
                      <p className="text-xs text-muted-foreground">
                        This ensures your chatbot only works on your website for security.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {step === 3 && (
                <Card className="glass border-white/20">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Palette className="h-5 w-5 text-primary" />
                      <span>Customize your chatbot</span>
                    </CardTitle>
                    <CardDescription>
                      Make your AI assistant match your brand
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="branding.botName" className="text-sm font-medium text-foreground">
                        Bot Name *
                      </label>
                      <Input
                        id="branding.botName"
                        name="branding.botName"
                        value={formData.branding.botName}
                        onChange={handleInputChange}
                        className="bg-background/50 border-border/50 focus:border-primary/50"
                        placeholder="e.g., Assistant, Helper, Support Bot"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="branding.color" className="text-sm font-medium text-foreground">
                        Brand Color
                      </label>
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="color"
                            id="branding.color"
                            name="branding.color"
                            value={formData.branding.color}
                            onChange={handleInputChange}
                            className="h-10 w-16 border border-border/50 rounded-md cursor-pointer bg-background"
                          />
                        </div>
                        <Input
                          type="text"
                          value={formData.branding.color}
                          onChange={(e) => setFormData(prev => ({
                            ...prev,
                            branding: { ...prev.branding, color: e.target.value }
                          }))}
                          className="w-32 bg-background/50 border-border/50 focus:border-primary/50 text-sm"
                          placeholder="#3B82F6"
                        />
                        <div 
                          className="w-10 h-10 rounded-md border border-border/50 shadow-sm"
                          style={{ backgroundColor: formData.branding.color }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-6 border-t border-border/50">
              <div>
                {step > 1 && (
                  <Button
                    variant="outline"
                    onClick={handleBack}
                    className="glass border-white/20 hover:bg-white/10"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </Button>
                )}
              </div>
              <div className="flex space-x-3">
                <Button
                  variant="ghost"
                  onClick={onClose}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Skip for now
                </Button>
                {step < 3 ? (
                  <Button
                    onClick={handleNext}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue"
                  >
                    Next
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    onClick={handleCreateChatbot}
                    disabled={loading}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin -ml-1 mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Create Chatbot
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}