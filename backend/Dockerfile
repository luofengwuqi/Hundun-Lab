# 构建阶段：Maven 3.9 + JDK 17
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
# 先只拷 pom.xml，让依赖下载层可被 Docker 缓存
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
# 打包（默认跳过测试，要跑测试就把 -DskipTests 去掉）
RUN mvn -B -DskipTests package

# 运行阶段：只带 JRE，镜像更小
FROM eclipse-temurin:17-jre
WORKDIR /app
# Spring Boot 重打包后只有一个可执行 jar
COPY --from=build /app/target/*.jar app.jar
EXPOSE 5757
ENTRYPOINT ["java", "-jar", "app.jar"]
