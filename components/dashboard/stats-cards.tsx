"use client"

import { Bot, MessageSquare, Users, TrendingUp, Zap, Shield, Clock, Globe } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface StatsCardsProps {
  stats: {
    totalChatbots: number
    activeChatbots: number
    totalConversations: number
    totalMessages: number
    responseTime: string
    uptime: string
  }
}

export function StatsCards({ stats }: StatsCardsProps) {
  const cards = [
    {
      title: "Active Chatbots",
      value: `${stats.activeChatbots}/${stats.totalChatbots}`,
      description: "Chatbots currently online",
      icon: Bot,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      trend: "+12%",
      trendUp: true
    },
    {
      title: "Conversations",
      value: stats.totalConversations.toLocaleString(),
      description: "Total conversations this month",
      icon: MessageSquare,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
      trend: "+23%",
      trendUp: true
    },
    {
      title: "Messages",
      value: stats.totalMessages.toLocaleString(),
      description: "Messages processed today",
      icon: Users,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
      trend: "+8%",
      trendUp: true
    },
    {
      title: "Response Time",
      value: stats.responseTime,
      description: "Average response time",
      icon: Zap,
      color: "text-yellow-500",
      bgColor: "bg-yellow-500/10",
      trend: "-15%",
      trendUp: true
    },
    {
      title: "Uptime",
      value: stats.uptime,
      description: "System availability",
      icon: Shield,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      trend: "99.9%",
      trendUp: true
    },
    {
      title: "Global Reach",
      value: "24/7",
      description: "Always available worldwide",
      icon: Globe,
      color: "text-cyan-500",
      bgColor: "bg-cyan-500/10",
      trend: "Online",
      trendUp: true
    }
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cards.map((card, index) => {
        const Icon = card.icon
        return (
          <Card 
            key={index} 
            className="gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden"
          >
            {/* Background gradient effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div className={`w-10 h-10 ${card.bgColor} rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}>
                <Icon className={`w-5 h-5 ${card.color}`} />
              </div>
            </CardHeader>
            <CardContent className="relative z-10">
              <div className="text-2xl font-bold mb-1">{card.value}</div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  {card.description}
                </p>
                <Badge 
                  variant="secondary" 
                  className={`text-xs ${
                    card.trendUp ? 'text-green-600 bg-green-100 dark:bg-green-900/20' : 'text-red-600 bg-red-100 dark:bg-red-900/20'
                  }`}
                >
                  {card.trend}
                </Badge>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}