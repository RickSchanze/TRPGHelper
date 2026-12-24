namespace TRPGHelper.Api.Contracts;

public sealed record SheetAttributeDto(string Key, string Label, int Value, string? Formula);

public sealed record SheetSkillDto(string Name, int Value, string? Note);

public sealed record SheetProficienciesDto(
    List<string>? Armor,
    List<string>? Weapons,
    List<string>? Tools);

public sealed record SheetEquipmentItemDto(string Name, int Quantity, string? Note);

public sealed record SheetCombatDto(
    int HitPoints,
    int ArmorClass,
    int Initiative,
    int Speed,
    int ProficiencyBonus,
    int PassivePerception,
    Dictionary<string, int>? SavingThrows);

public sealed record SheetPersonalityDto(string? Trait, string? Ideal, string? Bond, string? Flaw);

/// <summary>卡面上的一条法术：名称 + 环阶（0 是戏法）+ 备注。</summary>
public sealed record SheetSpellDto(string Name, int Level, string? Note);

public sealed record CharacterSheetDto(
    List<SheetAttributeDto>? Attributes,
    List<SheetSkillDto>? Skills,
    List<string>? Items,
    string? Background,
    string? Notes,
    string? BackgroundName,
    string? BackgroundFeatureName,
    string? BackgroundFeatureText,
    string? Gender,
    string? Height,
    string? Weight,
    string? Appearance,
    List<string>? Languages,
    SheetProficienciesDto? Proficiencies,
    List<SheetEquipmentItemDto>? Equipment,
    SheetCombatDto? Combat,
    SheetPersonalityDto? Personality,
    Dictionary<string, string>? FeatureChoices,
    List<SheetSpellDto>? Spells,
    Dictionary<string, int>? ResourceValues = null,
    TRPGHelper.Domain.Cards.Investigator? Investigator = null);

public sealed record CharacterSummaryDto(
    Guid Id,
    string Name,
    string? Occupation,
    string? ClassName,
    string? SubclassName,
    string? RaceName,
    string? SubraceName,
    string? AlignmentName,
    int? Age,
    string? Summary,
    string? PortraitUrl,
    Guid SystemId,
    string SystemCode,
    string SystemName,
    int Level,
    bool IsFavorite,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? ClassProgression = null);

public sealed record CardLogDto(Guid Id, string Action, string ActionLabel, string? Note, DateTimeOffset CreatedAt);

public sealed record CharacterDetailDto(
    Guid Id,
    string Name,
    string? Occupation,
    string? ClassName,
    string? SubclassName,
    string? RaceName,
    string? SubraceName,
    string? AlignmentName,
    int? Age,
    string? Summary,
    string? PortraitUrl,
    Guid SystemId,
    string SystemCode,
    string SystemName,
    int Level,
    bool IsFavorite,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    CharacterSheetDto Sheet,
    IReadOnlyList<CardLogDto> Logs,
    Guid? ShareId);

public sealed record CreateCharacterRequest(
    Guid? SystemId,
    string? SystemCode,
    string Name,
    string? Occupation,
    string? ClassName,
    string? SubclassName,
    string? RaceName,
    string? SubraceName,
    string? AlignmentName,
    int? Age,
    string? Summary,
    string? PortraitUrl,
    CharacterSheetDto? Sheet,
    bool? IsFavorite,
    int? Level);

public sealed record UpdateCharacterRequest(
    string? Name,
    string? Occupation,
    string? ClassName,
    string? SubclassName,
    string? RaceName,
    string? SubraceName,
    string? AlignmentName,
    int? Age,
    string? Summary,
    string? PortraitUrl,
    CharacterSheetDto? Sheet,
    bool? IsFavorite,
    int? Level,
    DateTimeOffset? ExpectedUpdatedAt = null,
    Dictionary<string, int>? ResourceChanges = null);

public sealed record AddNoteRequest(string Note);

public sealed record UpdateResourceRequest(string Key, int? Value, bool Reset = false);

public sealed record CharacterResourcesDto(Dictionary<string, int> ResourceValues, DateTimeOffset UpdatedAt);

public sealed record CharacterStatsDto(
    int Total,
    int HighestLevel,
    int CreatedLast30Days);
