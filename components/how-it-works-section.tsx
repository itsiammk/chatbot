"use client"

import { Upload, Settings, Code, ArrowRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

const steps = [
  {
    number: "01",
    icon: Upload,
    title: "Upload Your Content",
    description: "Upload your FAQ documents, paste text, or import CSV files. Our system automatically processes and organizes your knowledge base.",
    color: "from-blue-500 to-cyan-500"
  },
  {
    number: "02", 
    icon: Settings,
    title: "Customize Your Bot",
    description: "Set your brand colors, choose an avatar, and configure the bot's personality. Preview how it will look on your website.",
    color: "from-purple-500 to-pink-500"
  },
  {
    number: "03",
    icon: Code,
    title: "Add to Your Site",
    description: "Copy the one-line embed code and paste it into your website. Your chatbot goes live instantly and starts helping customers.",
    color: "from-green-500 to-emerald-500"
  }
]

export function HowItWorksSection() {
  return (
    <section className="py-20 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            <span className="text-foreground">Get started in</span>
            <br />
            <span className="gradient-text">3 simple steps</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            From signup to live chatbot in under 5 minutes. No technical expertise required.
          </p>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <div key={index} className="relative">
                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-16 left-full w-12 h-0.5 bg-gradient-to-r from-border to-transparent z-0">
                    <ArrowRight className="absolute -right-2 -top-2 w-4 h-4 text-muted-foreground" />
                  </div>
                )}

                <Card className="gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 relative z-10">
                  <CardContent className="p-8 text-center">
                    {/* Step Number */}
                    <div className={`w-16 h-16 bg-gradient-to-r ${step.color} rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg`}>
                      <span className="text-2xl font-bold text-white">{step.number}</span>
                    </div>

                    {/* Icon */}
                    <div className="w-12 h-12 bg-background/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <Icon className="w-6 h-6 text-foreground" />
                    </div>

                    {/* Content */}
                    <h3 className="text-xl font-semibold mb-4">{step.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {step.description}
                    </p>
                  </CardContent>
                </Card>
              </div>
            )
          })}
        </div>

        {/* Demo Video Section */}
        <div className="mt-20 text-center">
          <div className="glass rounded-2xl p-8 border-white/20 backdrop-blur-xl max-w-4xl mx-auto">
            <h3 className="text-2xl font-bold mb-4 gradient-text">
              See it in action
            </h3>
            <p className="text-muted-foreground mb-8">
              Watch how easy it is to set up your first chatbot
            </p>
            
            {/* Video Placeholder */}
            <div className="relative bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl aspect-video flex items-center justify-center group cursor-pointer hover:scale-105 transition-transform duration-300">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-xl"></div>
              <div className="relative z-10 w-20 h-20 bg-white/10 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                <div className="w-0 h-0 border-l-[12px] border-l-white border-y-[8px] border-y-transparent ml-1"></div>
              </div>
              
              {/* Floating Elements */}
              <div className="absolute top-4 left-4 bg-green-500/20 backdrop-blur-sm rounded-full px-3 py-1 text-xs text-green-400 font-medium">
                ● Live Demo
              </div>
              <div className="absolute bottom-4 right-4 text-xs text-white/60">
                2:34 duration
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}