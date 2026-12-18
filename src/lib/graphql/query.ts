export const BUILD_SEQUENCE_QUERY = `
  query BuildingBuildSequence($projectId: ID!) {
    buildingBuildSequence(projectId: $projectId) {
      projectId
      projectName
      phases {
        step
        key
        title
        duration
        rangeStart
        rangeEnd
        primarySystem
        crew
        milestone
        summary
        callouts
      }
    }
  }
`;
