"use client"

import Link from "next/link"
import { Bot, Sparkles, ArrowRight, Play, Zap, Shield, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden gradient-bg">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-float" />
        <div className="absolute top-3/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-float-delayed" />
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-r from-cyan-500/5 to-blue-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-16">
        <div className="text-center">
          {/* Badge */}
          <Badge variant="secondary" className="mb-6 px-4 py-2 glass border-white/20">
            <Sparkles className="w-4 h-4 mr-2" />
            AI-Powered Customer Support
          </Badge>

          {/* Main Heading */}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
            <span className="gradient-text">Intelligent Chatbots</span>
            <br />
            <span className="text-foreground">for Your Website</span>
          </h1>

          {/* Subheading */}
          <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Transform your customer support with AI-powered chatbots that understand your business. 
            Set up in minutes, not hours.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link href="/signup">
              <Button size="xl" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue transition-all duration-200">
                <Sparkles className="mr-2 h-5 w-5" />
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Button size="xl" variant="outline" className="glass border-white/20 hover:bg-white/10">
              <Play className="mr-2 h-5 w-5" />
              Watch Demo
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-2xl mx-auto mb-16">
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <Zap className="h-5 w-5 text-yellow-400 mr-2" />
                <span className="text-2xl font-bold gradient-text">5 min</span>
              </div>
              <p className="text-sm text-muted-foreground">Setup Time</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <Users className="h-5 w-5 text-green-400 mr-2" />
                <span className="text-2xl font-bold gradient-text">10k+</span>
              </div>
              <p className="text-sm text-muted-foreground">Happy Customers</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <Shield className="h-5 w-5 text-blue-400 mr-2" />
                <span className="text-2xl font-bold gradient-text">99.9%</span>
              </div>
              <p className="text-sm text-muted-foreground">Uptime</p>
            </div>
          </div>

          {/* Hero Image/Demo */}
          <div className="relative max-w-4xl mx-auto">
            <div className="glass rounded-2xl p-8 border-white/20 shadow-2xl backdrop-blur-xl">
              <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl p-6 text-left">
                <div className="flex items-center space-x-2 mb-4">
                  <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-gray-400 text-sm ml-4">Your Website</span>
                </div>
                
                {/* Chat Widget Preview */}
                <div className="bg-white rounded-lg shadow-lg p-4 max-w-sm ml-auto">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Support Bot</p>
                      <p className="text-xs text-gray-500">Online now</p>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="bg-gray-100 rounded-lg p-3 text-sm text-gray-800">
                      👋 Hi! How can I help you today?
                    </div>
                    <div className="bg-blue-500 text-white rounded-lg p-3 text-sm ml-8">
                      What are your business hours?
                    </div>
                    <div className="bg-gray-100 rounded-lg p-3 text-sm text-gray-800">
                      We&apos;re open Monday to Friday, 9 AM to 5 PM EST. Is there anything specific you&apos;d like to know?
                    </div>
                  </div>
                  
                  <div className="mt-3 flex items-center space-x-2">
                    <input 
                      type="text" 
                      placeholder="Type your message..."
                      className="flex-1 text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled
                    />
                    <button className="bg-blue-500 text-white p-2 rounded-lg">
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}