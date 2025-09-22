"use client"

import { Bot, Zap, Brain, Shield, Palette, BarChart3, Clock, Globe } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const features = [
  {
    icon: Bot,
    title: "Smart Knowledge Base",
    description: "Upload your FAQ content, documentation, or any text. Our system automatically processes and indexes it for instant retrieval.",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10"
  },
  {
    icon: Zap,
    title: "Lightning Fast Setup",
    description: "Get your chatbot running in under 5 minutes. Just copy and paste one line of code into your website.",
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10"
  },
  {
    icon: Brain,
    title: "AI-Powered Responses",
    description: "When your knowledge base doesn't have an answer, our AI generates helpful responses using Google's Gemini technology.",
    color: "text-purple-500",
    bgColor: "bg-purple-500/10"
  },
  {
    icon: Shield,
    title: "Secure & Reliable",
    description: "Enterprise-grade security with origin validation, rate limiting, and GDPR-compliant data handling.",
    color: "text-green-500",
    bgColor: "bg-green-500/10"
  },
  {
    icon: Palette,
    title: "Customizable Design",
    description: "Match your brand with custom colors, avatars, and messaging. The widget adapts to your website's design.",
    color: "text-pink-500",
    bgColor: "bg-pink-500/10"
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    description: "Track chat volume, response accuracy, and customer satisfaction to continuously improve your support.",
    color: "text-indigo-500",
    bgColor: "bg-indigo-500/10"
  },
  {
    icon: Clock,
    title: "24/7 Availability",
    description: "Your chatbot never sleeps. Provide instant support to customers around the clock, in any timezone.",
    color: "text-cyan-500",
    bgColor: "bg-cyan-500/10"
  },
  {
    icon: Globe,
    title: "Multi-language Support",
    description: "Serve customers in their preferred language with automatic translation and localized responses.",
    color: "text-orange-500",
    bgColor: "bg-orange-500/10"
  }
]

export function FeaturesSection() {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            <span className="gradient-text">Everything you need</span>
            <br />
            <span className="text-foreground">for intelligent customer support</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Our platform combines the power of your knowledge base with AI to deliver accurate, 
            helpful responses to your customers.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <Card 
                key={index} 
                className="gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group"
              >
                <CardHeader className="pb-4">
                  <div className={`w-12 h-12 ${feature.bgColor} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className={`w-6 h-6 ${feature.color}`} />
                  </div>
                  <CardTitle className="text-lg font-semibold">
                    {feature.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-muted-foreground leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Bottom CTA */}
        <div className="text-center mt-16">
          <div className="glass rounded-2xl p-8 border-white/20 backdrop-blur-xl max-w-2xl mx-auto">
            <h3 className="text-2xl font-bold mb-4 gradient-text">
              Ready to transform your customer support?
            </h3>
            <p className="text-muted-foreground mb-6">
              Join thousands of businesses already using AI-powered chatbots to provide better customer experiences.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-lg font-semibold shadow-lg neon-blue transition-all duration-200">
                Start Free Trial
              </button>
              <button className="border border-border/50 hover:bg-accent/50 px-6 py-3 rounded-lg font-semibold transition-colors">
                Schedule Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}